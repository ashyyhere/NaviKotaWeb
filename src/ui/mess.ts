import type { Place, MessPricing } from "../types";
import { syncRates, homePoi, originPos, save, state } from "../lib/store";
import { fares, fmtDist, hav } from "../lib/geo";
import { escapeHtml as esc, famous } from "./html";

const tiers = ["All", "Under ₹3,000", "₹3,000–₹4,000", "₹4,000+"];
let tier = 0;

export function prices(p: Place): string {
  const r = p.messPricing || {};
  const amount = [r.monthly && `₹${r.monthly.toLocaleString("en-IN")}/mo`,
    r.perDiet && `₹${r.perDiet.toLocaleString("en-IN")}/diet`].filter(Boolean).join(" · ");
  const tags = [r.diet, ...(r.meals || []), r.tiffin == null ? "" : r.tiffin ? "Tiffin delivery" : "No delivery",
    r.sundaySpecial && `Sunday · ${r.sundaySpecial}`];
  return `<div class="rates"><strong>${amount || "Price Not Listed"}</strong>
    <button data-act="rates" data-id="${esc(p.id)}">Add / Edit Price</button></div>
    <div class="tags">${tags.filter(Boolean).map(t => `<span>${esc(t)}</span>`).join("")}</div>`;
}

export function editRates(p: Place, done: () => void): void {
  const r = p.messPricing || {};
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Edit mess rates");
  dialog.innerHTML = `<form>
    <h2>${esc(p.name)}</h2>
    <div class="p-two"><label>₹ / month<input type="number" min="1" name="monthly" value="${r.monthly ?? ""}"></label>
    <label>₹ / diet<input type="number" min="1" name="perDiet" value="${r.perDiet ?? ""}"></label></div>
    <fieldset><legend>Meals included</legend>${["Breakfast","Lunch","Dinner"].map(m =>
      `<label><input type="checkbox" name="meals" value="${m}" ${r.meals?.includes(m) ? "checked" : ""}>${m}</label>`).join("")}</fieldset>
    <div class="p-two"><label>Food type<select name="diet"><option value="">Unknown</option>
      <option>Pure Veg</option><option>Veg</option><option>Veg &amp; Non-Veg</option><option>Non-Veg</option></select></label>
    <label>Tiffin delivery<select name="tiffin"><option value="">Unknown</option>
      <option value="true">Yes</option><option value="false">No</option></select></label></div>
    <label>Sunday special<input name="special" value="${esc(r.sundaySpecial || "")}"></label>
    <div class="p-actions"><button type="button">Cancel</button><button class="primary">Save locally</button></div>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form")!;
  form.querySelector<HTMLSelectElement>("[name=diet]")!.value = r.diet || "";
  form.querySelector<HTMLSelectElement>("[name=tiffin]")!.value = String(r.tiffin ?? "");
  form.querySelector("button")!.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  form.onsubmit = e => {
    e.preventDefault();
    const data = new FormData(form);
    p.messPricing = {
      monthly: Number(data.get("monthly")) || undefined,
      perDiet: Number(data.get("perDiet")) || undefined,
      meals: data.getAll("meals").map(String),
      diet: (data.get("diet") || undefined) as MessPricing["diet"],
      tiffin: data.get("tiffin") ? data.get("tiffin") === "true" : undefined,
      sundaySpecial: String(data.get("special")).trim() || undefined
    };
    syncRates(p);
    save();
    dialog.close();
    done();
  };
  dialog.showModal();
}

export function showMess(next = tier): void {
  tier = next;
  state.selected = null;
  const panel = document.getElementById("panel")!;
  panel.hidden = false;
  panel.innerHTML = `<div class="p-head"><h2>Nearby Mess</h2>
    <button data-act="close" aria-label="Close">×</button></div>
    <div class="filters">${tiers.map((t,i) => `<button data-act="tier" data-id="${i}" aria-pressed="${tier===i}">${t}</button>`).join("")}</div>
    <div class="p-body" id="mess-list"></div>`;
  refreshMess();
}

export function refreshMess(): void {
  const list = document.getElementById("mess-list");
  if (!list || list.parentElement?.hidden) return;
  const origin = originPos();
  const from = state.userPos ? "Live location" : homePoi()?.name;
  const items = state.pois.filter(p => {
    if (p.cat !== "stay" && !p.messPricing) return false;
    const m = p.messPricing?.monthly;
    return !tier || (m && (tier === 1 ? m < 3000 : tier === 2 ? m >= 3000 && m < 4000 : m >= 4000));
  }).map(p => ({p, km: origin ? hav(origin.lat, origin.lng, p.lat, p.lng) : 0}))
    .sort((a,b) => a.km - b.km);
  const scroll = list.scrollTop;
  list.innerHTML = `<div class="origin">${origin ? `Nearest to <b>${esc(from)}</b> · straight-line estimates` :
    "Set ★ Home on a pin or track your location to sort by distance."}
    <button data-act="locate">${state.tracking ? "Stop tracking" : "Track location"}</button></div>` +
    (items.map(({p,km}) => `<article>
      <button class="spot" data-act="spot" data-id="${esc(p.id)}">${esc(p.name)} ${p.id===state.homeId ? "★" : ""} ↗</button>
      ${origin ? `<div class="metrics">${fmtDist(km)} · ${Math.ceil(km / 4.8 * 60)} min walk · Auto ₹${fares(km).auto}</div>` : ""}
      ${famous(p)}${prices(p)}</article>`).join("") ||
      '<p>No listed monthly rates in this range. Choose All to add one.</p>');
  list.scrollTop = scroll;
}
