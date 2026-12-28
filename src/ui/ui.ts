import type { Category, Place } from "../types";
import { CATS, PRICE_LBL } from "../categories";
import { newPlaceId, HOME_KEY, STORE_KEY, THEME_KEY, homePoi, normalize, originPos, save, state } from "../lib/store";
import { fmtDist, hav } from "../lib/geo";
import { SEEDS } from "../data/places";
import { directory } from "./directory";
import { gallery, menu, foodEditor, bindFood, saveFood } from "./food";
import { prices, editRates, showMess, refreshMess } from "./mess";
import { escapeHtml, stars, famous } from "./html";
import {
  getMap,
  regroup,
  applyFilters,

  openPlace,
  refreshMarkerIcons,
  refreshThemeColors,
  removeMarker,

  renderAll,
  setAllDraggable,
  setCursor,
  setMarkerIcon
} from "../map/map";
import { previewRoute, closeRoute, navigateTo } from "../route/route";
import { startTracking, stopTracking } from "../location/location";

const panel = () => document.getElementById("panel")!;
const palette = () => document.getElementById("palette")!;

/* ---------------- theme ---------------- */

function isDark(): boolean {
  return document.documentElement.getAttribute("data-theme") !== "light";
}

function updateThemeBtn(): void {
  document.getElementById("theme-btn")!.textContent = isDark() ? "☾" : "☀";
}

export function toggleTheme(): void {
  const next = isDark() ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* ignore */
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "light" ? "#FFFDF7" : "#0b0d10");
  refreshThemeColors();
  updateThemeBtn();
}

/* ---------------- layers / chips ---------------- */

export function renderChips(): void {
  refreshMess();
  const counts=new Map<string,number>();
  for(const p of state.pois) counts.set(p.cat,(counts.get(p.cat)||0)+1);
  const cont = document.getElementById("layer-chips")!;
  cont.innerHTML = (Object.entries(CATS) as [string, Category][])
    .map(([k, v]) => {
      const n = counts.get(k) || 0;
      const on = !!state.categoryVisible[k];
      return `<button class="chip" style="--chip:${v.color}" type="button" data-cat="${k}" aria-pressed="${on}">
        <span class="dot" style="color:${v.color}"></span>
        <span>${v.label}</span><span class="n">${n}</span></button>`;
    })
    .join("");
  document.getElementById("layers-btn")!.querySelector(".n")!.textContent = String(
    Object.keys(CATS).filter(k => state.categoryVisible[k]).length
  );
}

export function toggleCat(k: string): void {
  state.categoryVisible[k] = !state.categoryVisible[k];
  if (state.categoryVisible[k]) {
    const places = state.pois.filter(p => p.cat === k);
    if (places.length) getMap().flyToBounds(places.map(p => [p.lat,p.lng] as [number,number]), {padding:[50,50],maxZoom:16,duration:.65});
  }
  renderChips();
  applyFilters();
}

function setAllCats(v: boolean): void {
  Object.keys(CATS).forEach(k => (state.categoryVisible[k] = v));
  renderChips();
  applyFilters();
}

function toggleLayersSheet(): void {
  document.getElementById("layers")!.classList.contains("open") ? closeLayersSheet() : openLayersSheet();
}

function openLayersSheet(): void {
  document.getElementById("layers")!.classList.add("open");
  document.getElementById("layers-scrim")!.hidden = false;
  document.getElementById("layers-btn")!.setAttribute("aria-expanded", "true");
}

function closeLayersSheet(): void {
  document.getElementById("layers")!.classList.remove("open");
  document.getElementById("layers-scrim")!.hidden = true;
  document.getElementById("layers-btn")!.setAttribute("aria-expanded", "false");
}

/* ---------------- detail panel ---------------- */

const addrCache = new Map<string, Promise<string>>();

function fetchAddress(lat: number, lng: number): Promise<string> {
  const key = lat.toFixed(4) + "," + lng.toFixed(4);
  let p = addrCache.get(key);
  if (!p) {
    p = fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&accept-language=en&lat=${lat}&lon=${lng}`
    )
      .then(r => (r.ok ? r.json() : Promise.reject(new Error("reverse-geocode"))))
      .then(j => (j && j.display_name ? String(j.display_name) : ""))
      .catch(() => "");
    addrCache.set(key, p);
  }
  return p;
}

export function openPanel(p: Place): void {
  state.selected = p.id;
  regroup();
  const el = panel();
  el.hidden = false;
  el.innerHTML = panelHTML(p);
  bindFood(el,p);
  previewRoute(p);
  const addrEl = el.querySelector<HTMLElement>("#loc-addr");
  if (addrEl) {
    fetchAddress(p.lat, p.lng).then(s => {
      if (!addrEl.isConnected) return;
      addrEl.textContent = s || `Full address unavailable · ${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`;
    });
  }
}

export function openAbout(): void {
  state.selected = "about";
  const el = panel();
  getMap().closePopup();
  el.hidden = false;
  el.innerHTML = aboutHTML();
}

export function closePanel(): void {
  state.selected = null;
  regroup();
  panel().hidden = true;
  getMap().closePopup();
}

function refreshPanel(): void {
  if (!state.selected || state.selected === "about") return;
  const p = state.pois.find(x => x.id === state.selected);
  if (p) openPanel(p);
}

function locDistHTML(p: Place): string {
  const o = originPos();
  if (!o) return "Enable Track location or set Home to see distance.";
  return `~${fmtDist(hav(o.lat, o.lng, p.lat, p.lng))} from you`;
}

function panelHTML(p: Place): string {
  const catInfo = CATS[p.cat] || CATS.shop;
  const isHome = p.id === state.homeId;
  const opts = (Object.entries(CATS) as [string, Category][])
    .map(([k, v]) => `<option value="${k}" ${p.cat === k ? "selected" : ""}>${v.label}</option>`)
    .join("");
  const priceSel = PRICE_LBL.map((l, i) => `<option value="${i}" ${p.price === i ? "selected" : ""}>${l}</option>`).join("");
  const openSel = `<option value="open" ${p.open ? "selected" : ""}>Open</option><option value="closed" ${
    !p.open ? "selected" : ""
  }>Closed</option>`;

  const status = p.open ? '<span class="open-now">Open now</span>' : '<span class="closed-now">Closed</span>';

  const dishesHTML = p.dishes?.length
    ? `<div class="p-sec">Popular Dishes</div><div class="dish-list">${p.dishes
        .map(d => `<span class="dish-pill">${escapeHtml(d)}</span>`)
        .join("")}</div>`
    : "";
  const notesHTML = p.notes ? `<div class="p-notes">${escapeHtml(p.notes)}</div>` : "";

  return `
  <div class="p-grip"></div>
  <div class="p-head">
    <div style="flex:1;min-width:0">
      <div class="p-cat-pill" style="background:${catInfo.color}">${catInfo.letter} · ${catInfo.label}</div>
      <h2>${escapeHtml(p.name)} ${isHome ? '<span style="color:#ffb454">★</span>' : ""}</h2>
      <div class="kind">${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}</div>
    </div>
    <button class="p-close" data-act="close" aria-label="Close">×</button>
  </div>
  <div class="p-body">
    ${gallery(p)}
    <div id="mobile-trip" class="metrics"></div>
    ${famous(p)}
    <div id="mess-prices">${p.cat === "stay" || p.messPricing ? prices(p) : ""}</div>
    ${p.menu?.length ? notesHTML : ""}
    ${menu(p)}
    <div class="status-line">
      <span class="dot ${p.open ? "open" : "closed"}"></span>
      ${p.open && !p.hours && p.menu ? "Hours unconfirmed" : status}
      ${p.price ? `<span class="badge">${PRICE_LBL[p.price]}</span>` : ""}
      ${p.hours ? `<span class="badge">${escapeHtml(p.hours)}</span>` : ""}
    </div>
    ${p.rating ? `<div class="google-rate">Google ${stars(p.rating)} ${p.rating.toFixed(1)} (${p.ratingCount ?? 0})</div>` : ""}
    ${p.menu?.length ? "" : notesHTML}
    ${p.menu?.length ? "" : dishesHTML}
    <div class="p-sec">Location</div>
    <div class="loc">
      <div class="loc-addr" id="loc-addr">Looking up address…</div>
      <div class="loc-dist">${escapeHtml(locDistHTML(p))}</div>
    </div>
    <a class="g-link" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      p.name + " Kota"
    )}">See listing &amp; reviews on Google ↗</a>

    <div class="p-sec">Edit</div>
    <label class="f" for="ed-name">Place name</label>
    <input id="ed-name" value="${escapeHtml(p.name)}">
    <label class="f" for="ed-famous">Famous dishes · comma separated</label>
    <input id="ed-famous" value="${escapeHtml(p.famousDishes?.join(", ") || "")}" placeholder="Pyaaz Kachori, Jalebi">
    <label class="f">Category</label>
    <select id="ed-cat">${opts}</select>
    <div class="p-two">
      <div><label class="f">Hours</label><input type="text" id="ed-hours" value="${escapeHtml(p.hours ?? "")}" placeholder="e.g. 9:00 AM – 6:30 PM"></div>
      <div><label class="f">Status</label><select id="ed-open">${openSel}</select></div>
    </div>
    <div class="p-two">
      <div><label class="f">Price</label><select id="ed-price">${priceSel}</select></div>
      <div><label class="f">Notes</label></div>
    </div>
    <textarea id="ed-notes">${escapeHtml(p.notes ?? "")}</textarea>
    ${foodEditor(p)}
    ${p.cat !== "stay" && !p.messPricing ? `<button class="add-plan" data-act="rates" data-id="${escapeHtml(p.id)}">Add mess plan</button>` : ""}

    <div class="p-sec">Reviews</div>
    ${reviewsHTML(p)}

    <div class="p-actions place-actions">
      <button data-act="nav" data-id="${escapeHtml(p.id)}">Navigate</button>
      <button class="${isHome ? "on" : ""}" data-act="home" data-id="${escapeHtml(p.id)}">${isHome ? "★ Home" : "Home"}</button>
      <button data-act="save" data-id="${escapeHtml(p.id)}">Save</button>
      <button class="danger" data-act="del" data-id="${escapeHtml(p.id)}">Delete</button>
    </div>
    <div class="moved-hint">${
      state.editMode ? "Drag the pin to reposition it." : "Tip: turn on Drag mode (⌘K) to reposition pins."
    }</div>
  </div>`;
}

function reviewsHTML(p: Place): string {
  const reviews = p.reviews || [];
  let h = "";
  if (reviews.length) {
    const avg = (reviews.reduce((a, r) => a + r.s, 0) / reviews.length).toFixed(1);
    h += `<div class="rev-list"><div class="rev-meta" style="margin:4px 0 2px">Local avg ${avg} ${stars(+avg)}</div>`;
    reviews
      .slice(-6)
      .reverse()
      .forEach(r => {
        h += `<div class="rev"><span class="stars">${stars(r.s)}</span><span class="rev-txt">${escapeHtml(
          r.t
        )}</span><span class="rev-meta">${escapeHtml(r.n)} · ${escapeHtml(r.d)}</span></div>`;
      });
    h += `</div>`;
  } else {
    h += `<div class="rev-empty">No local reviews yet.</div>`;
  }
  return h;
}

function aboutHTML(): string {
  return `
  <div class="p-grip"></div>
  <div class="p-head">
    <div style="flex:1;min-width:0">
      <h2>NaviKota</h2>
      <div class="kind">coaching city · mapped</div>
    </div>
    <button class="p-close" data-act="close" aria-label="Close">×</button>
  </div>
  <div class="p-body">
    <p style="font-size:12.5px;line-height:1.6;color:var(--fg-2);margin:0 0 12px">
      A map-guide to Kota — the coaching city. Coachings, hostels, food, CBT centres &amp; more,
      with live tracking and auto/rapido/uber fares. Seed locations are approximate; use
      <b>Drag mode</b> to fix pin spots. Your edits live in this browser's localStorage.
    </p>
    <div class="p-sec">Actions</div>
    <div class="p-actions">
      <button data-act="track">Track</button>
      <button data-act="add">Add place</button>
      <button data-act="drag">Drag mode</button>
    </div>
    <div class="p-actions">
      <button data-act="export">Export</button>
      <button data-act="import">Import</button>
      <button class="danger" data-act="clear">Reset</button>
    </div>
    <div class="p-sec">Data</div>
    <div class="rev-list">
      <div class="rev"><span class="rev-txt">${state.pois.length} places loaded</span><span class="rev-meta">seeded with real Kota landmarks</span></div>
      <div class="rev"><span class="rev-txt">Basemap</span><span class="rev-meta">© OpenStreetMap contributors</span></div>
    </div>
    <div class="p-sec">Data sources</div>
    <a href="https://overturemaps.org/attribution/" target="_blank" rel="noopener">Overture Maps Foundation and contributors</a>
    <div class="p-sec">About</div>
    <div style="font-size:12px;color:var(--fg-3);line-height:1.7">
      Built by <b>ashyy</b> for Kota's coaching students.<br>
      Basemap &copy; OpenStreetMap contributors.
    </div>
  </div>`;
}

/* ---------------- panel actions ---------------- */

export function handlePanelAction(act: string, id: string): void {
  switch (act) {
    case "mess": getMap().closePopup(); closeLayersSheet(); showMess(0); break;
    case "tier": showMess(Number(id)); break;
    case "locate": toggleTrack(); refreshMess(); break;
    case "spot": openPlace(id); break;
    case "rates": {
      const p = state.pois.find(x => x.id === id);
      if (p) editRates(p, () => {
        const box = document.getElementById("mess-prices");
        if (box) {
          box.innerHTML = prices(p);
          panel().querySelector(".add-plan")?.remove();
        }
        refreshMess();
      });
      break;
    }
    case "close":
      closePanel();
      break;
    case "nav":
      navigateTo(id);
      closePanel();
      break;
    case "home":
      toggleHome(id);
      break;
    case "save":
      savePlace(id);
      break;
    case "del":
      deletePlace(id);
      break;
    case "review":
      addReview(id);
      break;
    case "track":
      toggleTrack();
      closePanel();
      break;
    case "add":
      toggleAddMode();
      closePanel();
      break;
    case "drag":
      toggleDragMode();
      closePanel();
      break;
    case "export":
      exportData();
      break;
    case "import":
      document.getElementById("import-file")!.click();
      break;
    case "clear":
      clearAll();
      break;
  }
}

function savePlace(id: string): void {
  const p = state.pois.find(x => x.id === id);
  if (!p) return;
  p.cat = (document.getElementById("ed-cat") as HTMLSelectElement).value as Place["cat"];
  p.name = panel().querySelector<HTMLInputElement>("#ed-name")!.value.trim() || p.name;
  const dishes = panel().querySelector<HTMLInputElement>("#ed-famous")!.value.split(",").map(d => d.trim()).filter(Boolean);
  if (dishes.join(", ") !== p.famousDishes?.join(", ")) p.dishSuggested = false;
  p.famousDishes = dishes;
  p.hours = (document.getElementById("ed-hours") as HTMLInputElement).value.trim();
  p.open = (document.getElementById("ed-open") as HTMLSelectElement).value === "open";
  p.price = Number((document.getElementById("ed-price") as HTMLSelectElement).value) || 0;
  p.notes = (document.getElementById("ed-notes") as HTMLTextAreaElement).value.trim();
  saveFood(p, panel());
  normalize(p);
  save();
  setMarkerIcon(id);
  regroup();
  renderChips();
  openPanel(p);
}

function toggleHome(id: string): void {
  const p = state.pois.find(x => x.id === id);
  if (!p) return;
  state.homeId = state.homeId === id ? null : id;
  if (state.homeId) localStorage.setItem(HOME_KEY, state.homeId);
  else localStorage.removeItem(HOME_KEY);
  refreshMarkerIcons();
  regroup();
  openPanel(p);
}

function deletePlace(id: string): void {
  const p = state.pois.find(x => x.id === id);
  if (p && !confirm(`Delete "${p.name}"?`)) return;
  state.pois = state.pois.filter(x => x.id !== id);
  save();
  if (state.homeId === id) {
    state.homeId = null;
    localStorage.removeItem(HOME_KEY);
  }
  if (state.destination?.id === id) closeRoute();
  removeMarker(id);
  document.dispatchEvent(new Event("routechange"));
  renderChips();
  closePanel();
}

function addReview(id: string): void {
  const p = state.pois.find(x => x.id === id);
  if (!p) return;
  const n = (document.getElementById("rv-name") as HTMLInputElement).value.trim() || "Anonymous";
  const s = Number((document.getElementById("rv-stars") as HTMLSelectElement).value);
  const t = (document.getElementById("rv-text") as HTMLInputElement).value.trim();
  if (!t) return;
  p.reviews = p.reviews || [];
  p.reviews.push({ n, s, t, d: new Date().toISOString().slice(0, 10) });
  save();
  openPanel(p);
}

function clearAll(): void {
  if (!confirm("Remove all map data and restore the default map?")) return;
  localStorage.removeItem(STORE_KEY);
  localStorage.removeItem(HOME_KEY);
  state.homeId = null;
  closeRoute();
  state.pois = SEEDS.map(s => normalize({ ...s }));
  save();
  renderAll();
  closePanel();
}

function exportData(): void {
  const blob = new Blob([JSON.stringify({ pois: state.pois, homeId: state.homeId }, null, 2)], {
    type: "application/json"
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "kota-map-pois.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

function importData(file: File): void {
  if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(String(r.result));
      const list = Array.isArray(data) ? data : data.pois || null;
      if (!Array.isArray(list)) throw new Error("bad");
      list.forEach((x: Place) => {
        if (!x.id) x.id = newPlaceId();
        if (!Object.hasOwn(CATS, x.cat) || typeof x.name !== "string" ||
            !Number.isFinite(x.lat) || !Number.isFinite(x.lng)) throw new Error("Invalid place");
        x.id = String(x.id);
      });
      const merged = new Map(state.pois.map(p => [p.id, p]));
      for (const p of list) {
        const incoming = {...merged.get(p.id), ...p};
        if (p.messPricing && !p.messDetails) delete incoming.messDetails;
        merged.set(p.id, normalize(incoming));
      }
      state.pois = [...merged.values()];
      if (Object.hasOwn(data, "homeId")) {
        state.homeId = data.homeId || null;
        if (state.homeId) localStorage.setItem(HOME_KEY, state.homeId);
        else localStorage.removeItem(HOME_KEY);
      }
      closeRoute();
      save();
      renderAll();
      closePanel();
    } catch {
      alert("Import failed: not a valid export file.");
    }
  };
  r.readAsText(file);
}

/* ---------------- commands ---------------- */

type Cmd = { id: string; label: string; hint: string; run: () => void };

function toggleTrack(): void {
  if (state.tracking) stopTracking();
  else startTracking();
}

function toggleAddMode(): void {
  state.addMode = !state.addMode;
  document.body.classList.toggle("adding", state.addMode);
  setCursor(state.addMode ? "crosshair" : "");
}

function toggleDragMode(): void {
  state.editMode = !state.editMode;
  document.body.classList.toggle("dragging", state.editMode);
  setAllDraggable(state.editMode);
  refreshPanel();
}

function toggleOpenOnly(): void {
  state.openOnly = !state.openOnly;
  applyFilters();
}

function cyclePrice(): void {
  const seq: (number | "any")[] = ["any", 0, 1, 2, 3, 4];
  const i = seq.indexOf(state.priceFilter);
  state.priceFilter = seq[(i + 1) % seq.length];
  applyFilters();
}

function goHome(): void {
  const hp = homePoi();
  if (hp) openPlace(hp.id);
}

function commandList(q: string): Cmd[] {
  const list: Cmd[] = [
    { id: "mess", label: "Nearby Mess", hint: "monthly rates", run: () => showMess(0) },
    {
      id: "track",
      label: state.tracking ? "Stop tracking" : "Track location",
      hint: "live position",
      run: toggleTrack
    },
    { id: "add", label: state.addMode ? "Exit add mode" : "Add a place", hint: "click the map to drop", run: toggleAddMode },
    { id: "drag", label: state.editMode ? "Drag mode: on" : "Drag mode: off", hint: "reposition pins", run: toggleDragMode },
    { id: "open", label: state.openOnly ? "Only open now ✓" : "Only open now", hint: "hide closed places", run: toggleOpenOnly },
    {
      id: "price",
      label: `Price: ${state.priceFilter === "any" ? "any" : PRICE_LBL[state.priceFilter]}`,
      hint: "free · ₹ · ₹₹ · ₹₹₹ · ₹₹₹₹",
      run: cyclePrice
    },
    {
      id: "theme",
      label: `Theme: ${isDark() ? "dark" : "light"}`,
      hint: `switch to ${isDark() ? "light" : "dark"}`,
      run: () => {
        toggleTheme();
        closePalette();
      }
    }
  ];
  const hp = homePoi();
  if (hp) list.unshift({ id: "home", label: "Go home", hint: hp.name, run: goHome });
  list.push(
    { id: "export", label: "Export data", hint: "download JSON", run: exportData },
    { id: "import", label: "Import data", hint: "load a JSON file", run: () => document.getElementById("import-file")!.click() },
    { id: "clear", label: "Reset map", hint: "restore default data", run: clearAll }
  );
  if (!q) return list;
  return list.filter(c => (c.label + " " + c.hint).toLowerCase().includes(q));
}

/* ---------------- palette ---------------- */

let cmdRuns: Record<string, () => void> = {};
let palRows: HTMLElement[] = [];
let palSelected = 0;

export function openPalette(): void {
  palette().hidden = false;
  const input = document.getElementById("palette-input") as HTMLInputElement;
  input.value = "";
  input.focus();
  renderPalette();
}

export function closePalette(): void {
  palette().hidden = true;
}

function togglePalette(): void {
  palette().hidden ? openPalette() : closePalette();
}

function dishRank(p: Place, q: string): number {
  if (!q) return 0;
  const highlights = [...p.famousDishes || [], ...p.menu?.flatMap(g=>g.items.filter(i=>i.isFamous).map(i=>i.name)) || []];
  if (highlights.some(d => d.toLowerCase() === q)) return 2;
  return Number(highlights.some(d => d.toLowerCase().includes(q)));
}

function matches(p: Place, q: string): boolean {
  if (!q) return true;
  const hay = (
    p.name +
    " " +
    (CATS[p.cat]?.label || "") +
    " " +
    [p.tags?.["name:hi"],p.tags?.cuisine,p.tags?.["addr:suburb"],p.communityTag].join(" ") + " " +
    (p.menu || []).flatMap(g => [g.category, ...g.items.map(i => i.name)]).join(" ") + " " +
    (p.dishes || []).join(" ") +
    " " +
    (p.notes || "") +
    " " +
    (PRICE_LBL[p.price ?? 0] || "")
  ).toLowerCase();
  return !!dishRank(p, q) || hay.includes(q);
}

function mark(text: string, q: string): string {
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q);
  if (i === -1) return text;
  return text.slice(0, i) + "<mark>" + text.slice(i, i + q.length) + "</mark>" + text.slice(i + q.length);
}

function placeRow(p: Place, q: string): string {
  const dishMatch = q && p.dishes?.find(d => d.toLowerCase().includes(q));
  const dishHint = dishMatch ? ` · 🍽 ${dishMatch}` : p.dishes?.length ? ` · ${p.dishes.slice(0, 2).join(", ")}` : "";
  const sub = `${CATS[p.cat]?.label || ""}${p.price ? " · " + PRICE_LBL[p.price] : ""}${dishHint}`;
  const meta = p.open ? '<span class="row-meta open">open</span>' : '<span class="row-meta shut">closed</span>';
  return `<div class="row" data-id="${escapeHtml(p.id)}" role="option">
    <span class="row-title">${mark(escapeHtml(p.name), q)}</span>
    <span class="row-sub">${escapeHtml(sub)}</span>
    ${famous(p)}
    ${dishRank(p,q) ? '<span class="row-meta">Famous Spot</span>' : meta}
  </div>`;
}

function renderPalette(): void {
  const q = (document.getElementById("palette-input") as HTMLInputElement).value.trim().toLowerCase();
  const t0 = performance.now();
  const res = document.getElementById("palette-results")!;
  const places = state.pois.filter(p => matches(p, q)).sort((a,b) => dishRank(b,q) - dishRank(a,q));
  const cmds = commandList(q);
  cmdRuns = {};
  let html = "";
  if (places.length) {
    html += `<div class="grp">Places</div>`;
    places.forEach(p => (html += placeRow(p, q)));
  }
  if (cmds.length) {
    html += `<div class="grp">Commands</div>`;
    cmds.forEach(c => {
      cmdRuns[c.id] = c.run;
      html += `<div class="row" data-cmd="${c.id}"><span class="row-title">${escapeHtml(c.label)}</span><span class="row-sub">${escapeHtml(
        c.hint
      )}</span></div>`;
    });
  }
  if (!places.length && !cmds.length) {
    html += `<div class="empty"><b>No matches.</b><br>Try one of these:<br>
      <code data-q="burger">burger</code><code data-q="momos">momos</code>
      <code data-q="kachori">kachori</code><code data-q="ramen">ramen</code></div>`;
  }
  res.innerHTML = html;
  palRows = Array.from(res.querySelectorAll(".row"));
  palSelected = 0;
  document.getElementById("palette-timing")!.textContent =
    Math.max(0, Math.round(performance.now() - t0)) + "ms";
  document.getElementById("palette-count")!.textContent = String(palRows.length);
  setSelected();
}

function setSelected(): void {
  palRows.forEach((r, i) => r.setAttribute("aria-selected", String(i === palSelected)));
  palRows[palSelected]?.scrollIntoView({ block: "nearest" });
}

function clickRow(row: HTMLElement): void {
  const id = row.dataset.id;
  if (id) {
    closePalette();
    openPlace(id);
    return;
  }
  const c = row.dataset.cmd;
  if (c && cmdRuns[c]) { closePalette(); cmdRuns[c](); }
}

function routeSelected(): void {
  const row = palRows[palSelected];
  if (!row) return;
  const id = row.dataset.id;
  if (id) {
    closePalette();
    navigateTo(id);
  }
}

function onPaletteKeydown(e: KeyboardEvent): void {
  if (palette().hidden) return;
  if (e.key === "ArrowDown") {
    e.preventDefault();
    if (palRows.length) palSelected = (palSelected + 1) % palRows.length;
    setSelected();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    if (palRows.length) palSelected = (palSelected - 1 + palRows.length) % palRows.length;
    setSelected();
  } else if (e.key === "Tab") {
    e.preventDefault();
    routeSelected();
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (palRows[palSelected]) clickRow(palRows[palSelected]);
  }
}

/* ---------------- init ---------------- */

export function initUI(): void {
  updateThemeBtn();
  document.addEventListener("trackingchange", () => {
    const p = state.pois.find(x => x.id === state.selected);
    const dist = panel().querySelector(".loc-dist");
    if (p && dist) dist.textContent = locDistHTML(p);
  });

  document.getElementById("brand-btn")!.onclick = () => (state.selected === "about" ? closePanel() : openAbout());
  document.getElementById("open-search")!.onclick = togglePalette;
  document.getElementById("theme-btn")!.onclick = toggleTheme;
  document.getElementById("food-btn")!.onclick = () => {
    closeLayersSheet();
    closePanel();
    directory();
  };
  document.getElementById("layers-btn")!.onclick = toggleLayersSheet;
  document.getElementById("layers-scrim")!.onclick = closeLayersSheet;
  document.getElementById("palette-close")!.onclick = closePalette;
  document.getElementById("rb-close")!.onclick = closeRoute;

  const input = document.getElementById("palette-input") as HTMLInputElement;
  input.addEventListener("input", renderPalette);
  input.addEventListener("keydown", onPaletteKeydown);

  document.getElementById("layer-chips")!.addEventListener("click", e => {
    const chip = (e.target as HTMLElement).closest(".chip") as HTMLElement | null;
    if (chip && chip.dataset.cat) toggleCat(chip.dataset.cat);
  });

  document.getElementById("layers")!.addEventListener("click", e => {
    const b = (e.target as HTMLElement).closest("button") as HTMLElement | null;
    if (!b) return;
    if (b.dataset.all === "") setAllCats(true);
    else if (b.dataset.none === "") setAllCats(false);
    else if (b.classList.contains("layers-close")) closeLayersSheet();
  });

  document.getElementById("palette-results")!.addEventListener("click", e => {
    const row = (e.target as HTMLElement).closest(".row") as HTMLElement | null;
    if (row) {
      clickRow(row);
      return;
    }
    const code = (e.target as HTMLElement).closest("code[data-q]") as HTMLElement | null;
    if (code) {
      (document.getElementById("palette-input") as HTMLInputElement).value = code.dataset.q!;
      renderPalette();
      (document.getElementById("palette-input") as HTMLInputElement).focus();
    }
  });

  document.getElementById("import-file")!.addEventListener("change", e => {
    const input = e.target as HTMLInputElement;
    if (input.files && input.files[0]) importData(input.files[0]);
    input.value = "";
  });

  document.addEventListener("click", e => {
    const el = (e.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
    if (!el || !el.dataset.act) return;
    handlePanelAction(el.dataset.act, el.dataset.id || "");
  });

  document.addEventListener("keydown", e => {
    if (document.querySelector("dialog[open]")) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      togglePalette();
      return;
    }
    const target = e.target as HTMLElement;
    const typing = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
    if (!typing && e.key === "/") {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === "Escape") {
      if (!palette().hidden) closePalette();
      else if (!panel().hidden) closePanel();
      else closeLayersSheet();
    }
  });

  renderChips();
}
