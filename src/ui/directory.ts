import type { Place } from "../types";
import { CATS } from "../categories";
import { state, normalize, save } from "../lib/store";
import { getMap, openPlace, renderAll } from "../map/map";
import { escapeHtml as esc, famous } from "./html";

interface Result {
  type:string; id:number; tags?:Record<string,string>;
  lat?:number; lon?:number; center?:{lat:number;lon:number};
}

async function discover(signal:AbortSignal): Promise<Place[]> {
  const bounds = getMap().getBounds();
  const south = Math.max(25.04,bounds.getSouth()), north = Math.min(25.29,bounds.getNorth());
  const west = Math.max(75.72,bounds.getWest()), east = Math.min(75.99,bounds.getEast());
  if (south>=north || west>=east) throw Error("Move the map back to Kota.");
  const data = `[out:json][timeout:15];nwr["amenity"~"^(restaurant|cafe|fast_food|food_court)$"]["name"](${south},${west},${north},${east});out center 80;`;
  const response = await fetch("https://overpass-api.de/api/interpreter", {
    method:"POST", body:new URLSearchParams({data}), signal
  });
  if (!response.ok) throw Error("OSM is busy. Try again later.");
  const result = await response.json();
  if (!Array.isArray(result.elements) || result.remark) throw Error("Try a smaller map area.");
  const places: Place[] = [];
  for (const x of result.elements as Result[]) {
    const lat = x.center?.lat ?? x.lat, lng = x.center?.lon ?? x.lon;
    const name = x.tags?.name;
    if (!name || lat == null || lng == null || !bounds.contains([lat,lng])) continue;
    const kind = x.tags?.amenity;
    const id = `osm-${x.type}-${x.id}`;
    if (state.pois.some(p => p.id===id || (p.name.toLowerCase()===name.toLowerCase() &&
        Math.hypot(p.lat-lat,p.lng-lng)<.0006))) continue;
    places.push({id,name,lat,lng, cat:kind==="cafe"?"cafe":kind==="restaurant"?"restaurant":"streetfood",
      notes:`© OpenStreetMap contributors · ${x.tags?.cuisine || kind} · https://www.openstreetmap.org/${x.type}/${x.id}`});
  }
  return places;
}

export function directory() {
  const panel = document.getElementById("panel")!;
  panel.hidden = false;
  panel.innerHTML = `<div class="p-head"><h2>Kota food guide</h2><button data-act="close" aria-label="Close">×</button></div>
    <div class="food-filter">
      <input id="food-query" aria-label="Search directory" placeholder="Area, dish or place">
      <select aria-label="Food category"><option value="">All food spots</option>
      <option value="streetfood">Street food</option><option value="cafe">Cafés</option>
      <option value="restaurant">Restaurants</option><option value="stay">Mess</option></select>
      <label><input type="checkbox"> Discover More Nearby (Live OSM)</label>
      <small>Live search shares the visible Kota bounds with Overpass.</small>
    </div><div class="p-body" id="food-list"></div>`;
  const list = panel.querySelector<HTMLElement>("#food-list")!;
  const query = panel.querySelector<HTMLInputElement>("#food-query")!;
  const cat = panel.querySelector("select")!;
  const live = panel.querySelector<HTMLInputElement>("[type=checkbox]")!;
  let extra:Place[] = [], status = "";
  let controller: AbortController | undefined;
  let timer = 0;
  function draw() {
    const fold = (text:string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
      .replaceAll("rgn","rajeev gandhi nagar").replaceAll("rajiv","rajeev").replaceAll("kunhari","kunhadi");
    const q = fold(query.value.trim());
    const matches = (p:Place) => (!cat.value || p.cat===cat.value || (cat.value==="stay" && p.messPricing)) &&
      fold([p.name,p.notes,p.communityTag,...p.famousDishes||[],...p.menu?.flatMap(g=>g.items.map(i=>i.name))||[]]
        .join(" ")).includes(q);
    const local = state.pois.filter(p => (p.messPricing || ["restaurant","streetfood","cafe"].includes(p.cat) ||
      (p.cat==="stay" && /mess|tiffin/i.test(p.name))) && matches(p));
    const found = extra.filter(matches);
    list.innerHTML = (live.checked ? `<b>${esc(status || found.length+" nearby · © OpenStreetMap contributors")}</b>
      <button id="retry">Refresh</button>${found.map(p=>`<article>${esc(p.name)} · ${CATS[p.cat].label}
      <div class="metrics">${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}</div><button data-save="${esc(p.id)}">Save & view</button></article>`).join("")}` : "") +
      `<div class="grp">${local.length} saved spots</div>` +
      local.map(p=>`<article><button class="spot" data-act="spot" data-id="${esc(p.id)}">${esc(p.name)} ↗</button>
      ${famous(p)}<div>${esc(p.communityTag || CATS[p.cat].label)} ${p.messPricing?.monthly ? "· ~₹"+p.messPricing.monthly.toLocaleString("en-IN")+"/mo":""}</div></article>`).join("");
    list.scrollTop = 0;
  }
  function refresh() {
    clearTimeout(timer);
    controller?.abort();
    extra = [];
    status = "Looking up this area…";
    draw();
    if (!live.checked) return;
    timer = window.setTimeout(async () => {
      controller = new AbortController();
      const {signal} = controller;
      const timeout = setTimeout(()=>controller?.abort("timeout"),20000);
      try {
        const places = await discover(signal);
        if (signal.aborted) return;
        extra = places;
        status = "";
      } catch (e) {
        if (signal.aborted && signal.reason!=="timeout") return;
        status = e instanceof Error && !signal.aborted && !(e instanceof TypeError) ? e.message : "Live search unavailable. Retry or browse saved spots.";
      } finally { clearTimeout(timeout); }
      if (list.isConnected) draw();
    },750);
  }
  list.onclick = e => {
    const b = (e.target as HTMLElement).closest("button");
    if (b?.id==="retry") return refresh();
    const p = extra.find(p=>p.id===b?.dataset.save);
    if (!p || state.pois.some(x=>x.id===p.id)) return;
    state.pois.push(normalize(p));
    state.categoryVisible[p.cat] = true;
    save();
    renderAll();
    openPlace(p.id);
  };
  query.oninput = cat.onchange = draw;
  live.onchange = refresh;
  const moved = () => { if (live.checked) refresh(); };
  getMap().on("moveend", moved);
  const observer = new MutationObserver(()=>{
    if (list.isConnected && !panel.hidden) return;
    observer.disconnect();
    getMap().off("moveend",moved);
    clearTimeout(timer);
    controller?.abort();
  });
  observer.observe(panel,{childList:true,attributes:true,attributeFilter:["hidden"]});
  draw();
}
