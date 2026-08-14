import { state } from "../lib/store";
import { originPos } from "../lib/store";
import { fares, fmtDist, hav } from "../lib/geo";
import { removeRouteLine, setRouteLine, setView } from "../map/map";
import { registerPositionListener, startTracking } from "../location/location";

registerPositionListener(() => {
  if (state.destination) drawRoute();
});

export function navigateTo(id: string): void {
  const p = state.pois.find(x => x.id === id);
  if (!p) return;
  state.destination = p;
  if (!state.tracking) {
    startTracking();
    if (!state.tracking && !originPos()) {
      setBox(p.name, "Enable Track location or set Home to see distance.", "", "");
      showBox();
      return;
    }
  }
  state.following = true;
  drawRoute();
  const o = originPos();
  if (o) setView(o.lat, o.lng, 15);
  document.getElementById("routeDest")!.textContent = p.name;
  showBox();
}

export function closeRoute(): void {
  removeRouteLine();
  state.destination = null;
  document.getElementById("routeBox")!.classList.add("hidden");
}

function drawRoute(): void {
  removeRouteLine();
  const o = originPos();
  if (!o || !state.destination) return;
  const dest = state.destination;
  setRouteLine(o, { lat: dest.lat, lng: dest.lng });
  const km = hav(o.lat, o.lng, dest.lat, dest.lng);
  const c = fares(km);
  const minWalk = Math.ceil((km / 4.8) * 60);
  const minDrive = Math.ceil((km / 30) * 60);
  document.getElementById("routeDist")!.textContent =
    km < 1 ? `${Math.round(km * 1000)} m away` : `${km.toFixed(1)} km away`;
  document.getElementById("routeEta")!.textContent = `~${minWalk} min walking · ~${minDrive} min by auto`;
  document.getElementById("routeCost")!.textContent = `Auto ~₹${c.auto} · Rapido ~₹${c.rapido} · Uber ~₹${c.uber}`;
  (document.getElementById("gmapsLink") as HTMLAnchorElement).href =
    `https://www.google.com/maps/dir/?api=1&origin=${o.lat},${o.lng}&destination=${dest.lat},${dest.lng}&travelmode=driving`;
}

function setBox(dest: string, dist: string, eta: string, cost: string): void {
  document.getElementById("routeDest")!.textContent = dest;
  document.getElementById("routeDist")!.textContent = dist;
  document.getElementById("routeEta")!.textContent = eta;
  document.getElementById("routeCost")!.textContent = cost;
}

function showBox(): void {
  document.getElementById("routeBox")!.classList.remove("hidden");
}
