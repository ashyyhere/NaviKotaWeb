import { state } from "../lib/store";
import { follow, getMap, setUserMarker, removeUserMarker } from "../map/map";

let watchId: number | null = null;

export function initFollow(): void {
  document.getElementById("follow")!.onclick = () => {
    if (!state.tracking) return startTracking();
    follow(!state.following);
    if (state.following && state.userPos) {
      getMap().flyTo(state.userPos, Math.max(getMap().getZoom(),16), {duration:.55});
    }
  };
}

export function startTracking(): void {
  if (state.tracking) return;
  if (!navigator.geolocation) {
    alert("Geolocation is not supported in this browser.");
    return;
  }
  watchId = navigator.geolocation.watchPosition(
    onPos,
    err => {
      if (err.code === 1) alert("Location permission denied. Allow location in the browser prompt to use tracking.");
      else alert("Could not get your location: " + err.message);
      stopTracking();
    },
    { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 }
  );
  state.tracking = true;
  document.querySelector("#tools span")!.textContent = "Stop";
  follow(true);
}

export function stopTracking(): void {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  state.tracking = false;
  document.querySelector("#tools span")!.textContent = "Track";
  follow(false);
  state.userPos = null;
  removeUserMarker();
  document.dispatchEvent(new Event("trackingchange"));
}

function onPos(pos: GeolocationPosition): void {
  state.userPos = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy };
  document.dispatchEvent(new Event("trackingchange"));
  setUserMarker(state.userPos.lat, state.userPos.lng, state.userPos.acc, pos.coords.heading);

  if (state.following) {
    const map = getMap();
    if (map.getZoom() < 15 || !map.getBounds().contains(state.userPos))
      map.flyTo(state.userPos, Math.max(15,map.getZoom()), {duration:.55});
    else map.panTo(state.userPos, {animate:true, duration:.35});
  }
}
