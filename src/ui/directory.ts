import type { Place } from "../types";
import { CATS } from "../categories";
import { state, normalize, save } from "../lib/store";
import { getMap, openPlace, renderAll } from "../map/map";
import { escapeHtml as esc, famous } from "./html";

import { enrich, inside, kota, merge, scan, type Box } from "../lib/harvest";
import { thumbnail } from "./food";

function viewport(): Box {
  const b=getMap().getBounds();
  return [Math.max(kota[0],b.getSouth()),Math.max(kota[1],b.getWest()),
    Math.min(kota[2],b.getNorth()),Math.min(kota[3],b.getEast())];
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
      <div class="scan-actions"><button id="deep-scan">Scan entire area</button>
        <label><input type="checkbox"> Auto-scan on pan</label></div>
      <div id="scan-status" role="status"></div>
      <small>Live search shares the visible Kota bounds with Overpass.</small>
    </div><div class="p-body" id="food-list"></div>`;
  const list = panel.querySelector<HTMLElement>("#food-list")!;
  const query = panel.querySelector<HTMLInputElement>("#food-query")!;
  const cat = panel.querySelector("select")!;
  const live = panel.querySelector<HTMLInputElement>("[type=checkbox]")!;
  let extra:Place[] = [];
  let area:Box|undefined;
  const status=panel.querySelector<HTMLElement>("#scan-status")!;
  const button=panel.querySelector<HTMLButtonElement>("#deep-scan")!;
  let controller: AbortController | undefined;
  let timer = 0;
  function draw() {
    const fold = (text:string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
      .replaceAll("rgn","rajeev gandhi nagar").replaceAll("rajiv","rajeev").replaceAll("kunhari","kunhadi");
    const q = fold(query.value.trim());
    const matches = (p:Place) => (!cat.value || p.cat===cat.value || (cat.value==="stay" && p.messPricing)) &&
      fold([p.name,p.notes,p.communityTag,p.tags?.["name:hi"],p.tags?.cuisine,p.tags?.["addr:suburb"],...p.famousDishes||[],...p.menu?.flatMap(g=>g.items.map(i=>i.name))||[]]
        .join(" ")).includes(q);
    const local = state.pois.filter(p => (!area || inside(p,area)) && (p.messPricing || ["restaurant","streetfood","cafe"].includes(p.cat) ||
      (p.cat==="stay" && /mess|tiffin|मेस/i.test(p.name))) && matches(p));
    const found = extra.filter(matches);
    list.innerHTML = (area ? `<button id="all-food">All Kota</button>
      ${found.length?`<button id="save-all">Save all ${found.length} matches</button>`:""}
      ${found.map(p=>`<article>${thumbnail(p)}<b>${esc(p.name)}</b> · ${CATS[p.cat].label}
      ${famous(p)}<div class="metrics">${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}</div>
      <button data-save="${esc(p.id)}">Save & view</button></article>`).join("")}` : "") +
      `<div class="grp">${local.length} saved spots</div>` +
      local.map(p=>`<article>${thumbnail(p)}<button class="spot" data-act="spot" data-id="${esc(p.id)}">${esc(p.name)} ↗</button>
      ${famous(p)}<div>${esc(p.communityTag || CATS[p.cat].label)} ${p.messPricing?.monthly ? "· ~₹"+p.messPricing.monthly.toLocaleString("en-IN")+"/mo":""}</div></article>`).join("");
    list.scrollTop = 0;
  }
  function cancel() {
    clearTimeout(timer);
    controller?.abort();
    controller=undefined;
    button.textContent="Scan entire area";
  }
  function refresh() {
    cancel();
    extra=[];
    area=viewport();
    draw();
    if(area[0]>=area[2] || area[1]>=area[3]){
      status.textContent="Move the map back to Kota.";
      return;
    }
    const bounds=area;
    controller=new AbortController();
    const {signal}=controller;
    button.textContent="Cancel scan";
    const progress=(s:string)=>{if(!signal.aborted) status.textContent=s;};
    progress("Scanning local pins and OpenStreetMap…");
    timer=window.setTimeout(async()=>{
      try {
        const osm=await scan(bounds,signal,progress);
        if(signal.aborted) return;
        const saved=new Map(state.pois.map(p=>[p.id,p]));
        extra=merge(state.pois,osm).filter(p=>saved.get(p.id)!==p).map(enrich);
        progress(`${extra.length} new or updated · © OpenStreetMap contributors`);
      } catch {
        progress("Live scan failed. Saved results below. Retry when online.");
      } finally {
        if(!signal.aborted){
          cancel();
          draw();
        }
      }
    },live.checked?900:0);
  }
  button.onclick=()=>{
    if(controller){cancel();status.textContent="Scan stopped.";return;}
    refresh();
  };
  list.onclick=e=>{
    const b=(e.target as HTMLElement).closest("button");
    if(b?.id==="all-food"){
      cancel(); area=undefined; extra=[]; live.checked=false; status.textContent=""; draw(); return;
    }
    if(!b?.dataset.save && b?.id!=="save-all") return;
    const found=new Set(Array.from(list.querySelectorAll<HTMLElement>("[data-save]"),el=>el.dataset.save));
    const selected=extra.filter(p=>b.dataset.save?p.id===b.dataset.save:found.has(p.id));
    const next=new Map(state.pois.map(p=>[p.id,p]));
    const before=state.pois;
    for(const p of selected) next.set(p.id,normalize(p));
    state.pois=[...next.values()];
    try { save(); } catch {
      state.pois=before;
      status.textContent="Browser storage full. Export a backup before adding more.";
      return;
    }
    for(const p of selected) state.categoryVisible[p.cat]=true;
    if(state.destination){
      state.destination=next.get(state.destination.id)||null;
      document.dispatchEvent(new Event("routechange"));
    }
    renderAll();
    extra=extra.filter(p=>!selected.includes(p));
    status.textContent=`Saved ${selected.length} · ${extra.length} remaining`;
    if(b.dataset.save) openPlace(b.dataset.save);
    else draw();
  };
  query.oninput = cat.onchange = draw;
  live.onchange = () => { if(live.checked) refresh(); else {cancel(); status.textContent="Auto-scan off";} };
  const moved = () => { if (live.checked) refresh(); };
  getMap().on("moveend", moved);
  const observer = new MutationObserver(()=>{
    if (list.isConnected && !panel.hidden) return;
    observer.disconnect();
    getMap().off("moveend",moved);
    cancel();
  });
  observer.observe(panel,{childList:true,attributes:true,attributeFilter:["hidden"]});
  draw();
}
