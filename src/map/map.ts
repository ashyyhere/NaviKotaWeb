import { initBase } from "./base";
import { thumbnail } from "../ui/food";
import L from "leaflet";
import type { Place } from "../types";
import { CATS } from "../categories";
import { state, save, normalize, newPlaceId } from "../lib/store";
import { famous, escapeHtml } from "../ui/html";
import { openPanel } from "../ui/ui";

let map: L.Map;
const markers = new Map<string, L.Marker>();
let routeLine: L.Polyline | null = null;
let userMarker: L.Marker | null = null;
let accCircle: L.Circle | null = null;

let onRefresh: () => void = () => {};

export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function registerSidebarRefresh(fn: () => void): void {
  onRefresh = fn;
}

export function getMap(): L.Map {
  return map;
}

export function initMap(): L.Map {
  map = L.map("map", {
    zoomControl: true, zoomAnimation:false, minZoom:2, maxZoom:21,
    attributionControl: false
  }).setView([25.145, 75.842], 13);
  initBase(map);
  map.on("moveend", regroup);
  map.zoomControl.setPosition("bottomright");
  map.on("click", onMapClick);
  map.on("dragstart", () => {
    follow(false);
  });
  return map;
}

function pinIcon(cat: Place["cat"], isHome: boolean): L.DivIcon {
  const html = isHome
    ? `<div class="pin home">★</div>`
    : `<div class="pin" style="background:${CATS[cat]?.color || CATS.shop.color}"><span>${CATS[cat]?.letter || "S"}</span></div>`;
  return L.divIcon({
    className: "leaflet-div-icon",
    html,
    iconSize: [22, 22],
    iconAnchor: [11, 22]
  });
}

function markerFor(p: Place): L.Marker {
  const m = L.marker([p.lat, p.lng], { icon: pinIcon(p.cat, p.id === state.homeId), draggable: state.editMode, title: p.name });
  m.bindPopup(() => `${thumbnail(p)}<strong>${escapeHtml(p.name)}</strong>${famous(p)}`,
    {autoPan: false, closeButton: false, offset: [0,-20]});
  m.on("click", () => {
    openPanel(p);
    revealPin(p);
  });
  m.on("dragend", () => {
    const ll = m.getLatLng();
    p.lat = ll.lat;
    p.lng = ll.lng;
    save();
    regroup();
    document.dispatchEvent(new Event("routechange"));
    onRefresh();
  });
  return m;
}

export function isVisible(p: Place): boolean {
  if (!state.categoryVisible[p.cat]) return false;
  if (state.priceFilter !== "any" && (p.price || 0) !== state.priceFilter) return false;
  if (state.openOnly && p.open === false) return false;
  return true;
}

export function renderAll(): void {
  markers.forEach(m => map.removeLayer(m));
  markers.clear();
  clusterMarkers.clear();
  clusters.clearLayers();
  regroup();
  onRefresh();
}

const clusters = L.layerGroup();
const clusterMarkers=new Map<string,L.Marker>();
export function regroup(): void {
  if (!map.hasLayer(clusters)) clusters.addTo(map);
  const needed=new Set<string>();
  const viewport=map.getBounds().pad(.35);
  const zoom = map.getZoom();
  const groups = new Map<string,Place[]>();
  const size=zoom<15?46:32;
  const singles = new Map<string,Place>();
  for (const p of state.pois) {
    if (!isVisible(p)) continue;
    if(p.id!==state.selected && !viewport.contains(p))continue;
    if (state.editMode || p.id === state.homeId || p.id === state.selected) {
      singles.set(p.id,p);
      continue;
    }
    const point = map.project([p.lat,p.lng], zoom);
    const key=Math.floor(point.x/size)+","+Math.floor(point.y/size);
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key)!.push(p);
  }
  for (const [cell,members] of groups) {
    if (members.length === 1) {
      singles.set(members[0].id,members[0]);
      continue;
    }
    const signature=JSON.stringify([zoom,cell,members.map(p=>[p.id,p.lat,p.lng])]);
    needed.add(signature);
    if(clusterMarkers.has(signature)) continue;
    const bounds = L.latLngBounds(members.map(p => L.latLng(p.lat,p.lng)));
    const icon = L.divIcon({className:"cluster", html:String(members.length), iconSize:[32,32]});
    const cluster=L.marker(bounds.getCenter(), {icon, title:`${members.length} places · zoom in`})
      .on("click", () => {
        follow(false);
        if(zoom>=19){
          const list=document.createElement("div");
          list.className="stack-list";
          for(const p of members){
            const button=document.createElement("button");
            button.textContent=p.name;
            button.onclick=()=>openPlace(p.id);
            list.append(button);
          }
          L.popup().setLatLng(bounds.getCenter()).setContent(list).openOn(map);
        } else map.flyTo(bounds.getCenter(), Math.min(19, zoom + 2), {duration:.5});
      }).addTo(clusters);
    clusterMarkers.set(signature,cluster);
  }
  clusterMarkers.forEach((m,key)=>{
    if(!needed.has(key)){clusters.removeLayer(m);clusterMarkers.delete(key);}
  });
  markers.forEach((m,id)=>{
    if(!singles.has(id)){m.remove();markers.delete(id);}
  });
  for(const [id,p] of singles){
    if(!markers.has(id))markers.set(id,markerFor(p).addTo(map));
  }
}

export function applyFilters(): void {
  regroup();
  onRefresh();
}

export function refreshMarkerIcons(): void {
  const index=new Map(state.pois.map(p=>[p.id,p]));
  markers.forEach((m, id) => {
    const p = index.get(id);
    if (p) m.setIcon(pinIcon(p.cat, p.id === state.homeId));
  });
}

export function removeMarker(id: string): void {
  const m = markers.get(id);
  if (m) map.removeLayer(m);
  markers.delete(id);
  regroup();
}

export function setMarkerIcon(id: string): void {
  const m = markers.get(id);
  const p = state.pois.find(x => x.id === id);
  if (m && p) {
    m.options.title = p.name;
    m.setIcon(pinIcon(p.cat, p.id === state.homeId));
    m.getPopup()?.update();
  }
}

export function setAllDraggable(v: boolean): void {
  regroup();
  markers.forEach(m => {
    if (v) m.dragging?.enable();
    else m.dragging?.disable();
  });
}

export function setView(lat: number, lng: number, zoom: number): void {
  map.flyTo([lat, lng], zoom, {duration:.65});
}

export function setCursor(cursor: string): void {
  map.getContainer().style.cursor = cursor;
}

function onMapClick(e: L.LeafletMouseEvent): void {
  if (!state.addMode) return;
  const p = normalize({
    id: newPlaceId(),
    cat: "shop",
    name: "New place",
    lat: e.latlng.lat,
    lng: e.latlng.lng,
    notes: ""
  });
  state.addMode = false;
  document.body.classList.remove("adding");
  setCursor("");
  state.pois.push(p);
  const m = markerFor(p);
  markers.set(p.id, m);
  if (isVisible(p)) m.addTo(map);
  save();
  onRefresh();
  openPanel(p);
}

function revealPin(p: Place): void {
  const size = map.getSize();
  const mobile = size.x <= 850;
  const target = L.point(mobile ? size.x / 2 : (size.x + 425) / 2,
    mobile ? Math.min(size.y / 2, 75 + size.y * .2) : size.y / 2);
  const point = map.latLngToContainerPoint(p);
  if (mobile || point.x < 540 || point.y < 195 || point.x > size.x - 120)
    map.panBy(point.subtract(target), {animate:false});
}

export function openPlace(id: string): void {
  const p = state.pois.find(x => x.id === id);
  if (!p) return;
  follow(false);
  openPanel(p);
  const size = map.getSize();
  const zoom = Math.max(16,map.getZoom());
  const shift = size.x <= 850 ? L.point(0, size.y * .3 - 75) : L.point(-212,0);
  map.flyTo(map.unproject(map.project([p.lat,p.lng],zoom).add(shift),zoom), zoom, {duration:.65});
  markers.get(id)?.openPopup();
}

export function setRouteLine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): void {
  if (routeLine) {
    routeLine.setLatLngs([a,b]);
    return;
  }
  routeLine = L.polyline(
    [
      [a.lat, a.lng],
      [b.lat, b.lng]
    ],
    { interactive:false, className:"route-path", color: cssVar("--route"), weight: 4, dashArray: "5 7", opacity: 0.9 }
  ).addTo(map);
}

export function removeRouteLine(): void {
  if (routeLine) {
    map.removeLayer(routeLine);
    routeLine = null;
  }
}

export function follow(enabled: boolean): void {
  state.following = enabled;
  const button = document.getElementById("follow")!;
  button.setAttribute("aria-pressed", String(enabled));
  button.textContent = enabled ? "◎ Following" : "◎ Locate me";
}

export function setUserMarker(lat:number, lng:number, acc:number, heading:number|null): void {
  if (!userMarker) {
    userMarker = L.marker([lat,lng], {
      interactive:false, zIndexOffset:2000,
      icon:L.divIcon({className:"gps", iconSize:[18,18], html:"<i></i>"})
    }).addTo(map);
    accCircle = L.circle([lat,lng], {interactive:false, radius:acc, color:"#126cff", weight:1, fillOpacity:.13}).addTo(map);
  }
  userMarker.setLatLng([lat,lng]);
  accCircle!.setLatLng([lat,lng]).setRadius(acc);
  const arrow = userMarker.getElement()!.querySelector("i")!;
  arrow.hidden = !Number.isFinite(heading);
  arrow.style.transform = `rotate(${heading}deg)`;
}

export function removeUserMarker(): void {
  userMarker?.remove();
  accCircle?.remove();
  userMarker = accCircle = null;
}

export function refreshThemeColors(): void {
  routeLine?.setStyle({color:cssVar("--route")});
}
