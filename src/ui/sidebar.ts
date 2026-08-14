import type { Place } from "../types";
import { CATS } from "../categories";
import { SEEDS } from "../data/places";
import { HOME_KEY, STORE_KEY, homePoi, normalize, save, state } from "../lib/store";
import { escapeHtml } from "./html";
import {
  addMarkerLayer,
  applyFilters,
  hasMarkerLayer,
  isVisible,
  openMarkerPopup,
  rebuildPopup,
  refreshMarkerIcons,
  removeMarker,
  removeMarkerLayer,
  renderAll,
  setMarkerIcon,
  setView
} from "../map/map";
import { closeRoute } from "../route/route";

export function buildSidebar(): void {
  const cont = document.getElementById("cats")!;
  cont.innerHTML = (Object.entries(CATS) as [string, { label: string; color: string; letter: string }][])
    .map(([k, v]) => {
      const n = state.pois.filter(p => p.cat === k).length;
      return `<div class="cat" data-cat="${k}">
      <span class="sw" style="background:${state.categoryVisible[k] ? v.color : "transparent"}"></span>
      <span>${v.label}</span><span class="n">${n}</span></div>`;
    })
    .join("");
}

export function buildPlaces(): void {
  const sel = document.getElementById("placesList") as HTMLSelectElement;
  let html = `<option value="">Choose a place…</option>`;
  (Object.entries(CATS) as [string, { label: string; color: string; letter: string }][]).forEach(([k, v]) => {
    if (!state.categoryVisible[k]) return;
    const list = state.pois.filter(p => p.cat === k);
    if (!list.length) return;
    html += `<optgroup label="${v.label}">`;
    list.forEach(p => (html += `<option value="${p.id}">${escapeHtml(p.name)}</option>`));
    html += `</optgroup>`;
  });
  sel.innerHTML = html;
  sel.value = "";
}

export function refreshCounts(): void {
  document.querySelectorAll(".cat").forEach(el => {
    const k = (el as HTMLElement).dataset.cat!;
    el.querySelector(".n")!.textContent = String(state.pois.filter(p => p.cat === k).length);
    el.classList.toggle("hidden", !state.categoryVisible[k]);
  });
}

export function updateHomeCard(): void {
  const card = document.getElementById("homeCard")!;
  const hp = homePoi();
  if (!hp) {
    card.style.display = "none";
    return;
  }
  card.style.display = "";
  document.getElementById("homeName")!.textContent = hp.name + " · " + (CATS[hp.cat] ? CATS[hp.cat].label : "");
  refreshMarkerIcons();
}

export function toggleCat(k: string): void {
  state.categoryVisible[k] = !state.categoryVisible[k];
  buildSidebar();
  applyFilters();
}

export function jumpTo(id: string): void {
  const p = state.pois.find(x => x.id === id);
  if (!p) return;
  setView(p.lat, p.lng, 15);
  openMarkerPopup(p.id);
}

export function locateHome(): void {
  const hp = homePoi();
  if (!hp) return;
  setView(hp.lat, hp.lng, 15);
  openMarkerPopup(hp.id);
}

export function clearHome(): void {
  state.homeId = null;
  localStorage.removeItem(HOME_KEY);
  updateHomeCard();
}

export function toggleHome(id: string): void {
  const p = state.pois.find(x => x.id === id);
  if (!p) return;
  state.homeId = state.homeId === id ? null : id;
  if (state.homeId) localStorage.setItem(HOME_KEY, state.homeId);
  else localStorage.removeItem(HOME_KEY);
  updateHomeCard();
  rebuildPopup(id);
}

export function savePopup(id: string): void {
  const p = state.pois.find(x => x.id === id);
  if (!p) return;
  p.name = (document.getElementById("ed-name") as HTMLInputElement).value.trim() || p.name;
  p.cat = (document.getElementById("ed-cat") as HTMLSelectElement).value as Place["cat"];
  p.hours = (document.getElementById("ed-hours") as HTMLInputElement).value.trim();
  p.open = (document.getElementById("ed-open") as HTMLSelectElement).value === "open";
  p.price = Number((document.getElementById("ed-price") as HTMLSelectElement).value) || 0;
  p.notes = (document.getElementById("ed-notes") as HTMLTextAreaElement).value.trim();
  p.img = (document.getElementById("ed-img") as HTMLInputElement).value.trim();
  save();
  setMarkerIcon(id);
  rebuildPopup(id);
  if (isVisible(p)) addMarkerLayer(id);
  else removeMarkerLayer(id);
  buildSidebar();
  buildPlaces();
  refreshCounts();
  openMarkerPopup(id);
}

export function addReview(id: string): void {
  const p = state.pois.find(x => x.id === id);
  if (!p) return;
  const n = (document.getElementById("rv-name") as HTMLInputElement).value.trim() || "Anonymous";
  const s = Number((document.getElementById("rv-stars") as HTMLSelectElement).value);
  const t = (document.getElementById("rv-text") as HTMLInputElement).value.trim();
  if (!t) return;
  p.reviews = p.reviews || [];
  p.reviews.push({ n, s, t, d: new Date().toISOString().slice(0, 10) });
  save();
  rebuildPopup(id);
}

export function delPopup(id: string): void {
  state.pois = state.pois.filter(x => x.id !== id);
  save();
  if (state.homeId === id) {
    state.homeId = null;
    localStorage.removeItem(HOME_KEY);
  }
  removeMarker(id);
  if (state.destination && state.destination.id === id) closeRoute();
  buildSidebar();
  buildPlaces();
  refreshCounts();
  updateHomeCard();
}

export function clearAll(): void {
  if (confirm("Remove all map data and restore the default map?")) {
    localStorage.removeItem(STORE_KEY);
    localStorage.removeItem(HOME_KEY);
    state.homeId = null;
    state.pois = SEEDS.map(s => normalize({ ...s }));
    save();
    renderAll();
    buildSidebar();
  }
}

export function exportData(): void {
  const blob = new Blob([JSON.stringify({ pois: state.pois, homeId: state.homeId }, null, 2)], {
    type: "application/json"
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "kota-map-pois.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

export function importData(file: File): void {
  if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(String(r.result));
      const list = Array.isArray(data) ? data : data.pois || null;
      if (!Array.isArray(list)) throw new Error("bad");
      list.forEach((x: Place) => {
        if (!x.id) x.id = "m" + state.markerSeq++;
      });
      state.pois = state.pois.concat(list.map(normalize));
      if (data && data.homeId) state.homeId = data.homeId;
      save();
      renderAll();
      buildSidebar();
    } catch {
      alert("Import failed: not a valid export file.");
    }
  };
  r.readAsText(file);
}
