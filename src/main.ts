import "./styles.css";
import { CATS } from "./categories";
import { load, state } from "./lib/store";
import { popupContent } from "./ui/html";
import {
  addMarkerLayer,
  applyFilters,
  getMap,
  hasMarkerLayer,
  initMap,
  openMarkerPopup,
  registerPopupFactory,
  registerSidebarRefresh,
  renderAll,
  setAllDraggable,
  setCursor,
  setView
} from "./map/map";
import {
  buildPlaces,
  buildSidebar,
  clearAll,
  delPopup,
  exportData,
  importData,
  jumpTo,
  locateHome,
  clearHome,
  refreshCounts,
  savePopup,
  toggleCat,
  toggleHome,
  addReview
} from "./ui/sidebar";
import { startTracking, stopTracking } from "./location/location";
import { closeRoute, navigateTo } from "./route/route";

initMap();
registerPopupFactory(popupContent);
registerSidebarRefresh(() => {
  buildSidebar();
  buildPlaces();
  refreshCounts();
});

document.getElementById("btnTrack")!.onclick = () => (state.tracking ? stopTracking() : startTracking());

document.getElementById("btnLocate")!.onclick = () => {
  const t = state.pois.find(p => p.name.toLowerCase().includes("rajiv gandhi"));
  if (t) {
    setView(t.lat, t.lng, 15);
    openMarkerPopup(t.id);
  } else {
    setView(25.141, 75.843, 15);
  }
};

document.getElementById("btnAdd")!.onclick = () => {
  state.addMode = !state.addMode;
  document.getElementById("btnAdd")!.classList.toggle("on", state.addMode);
  setCursor(state.addMode ? "crosshair" : "");
};

document.getElementById("btnDrag")!.onclick = () => {
  state.editMode = !state.editMode;
  document.getElementById("btnDrag")!.classList.toggle("on", state.editMode);
  setAllDraggable(state.editMode);
};

document.getElementById("btnExport")!.onclick = exportData;
document.getElementById("btnImport")!.onclick = () => document.getElementById("importFile")!.click();
document.getElementById("btnClear")!.onclick = clearAll;
document.getElementById("importFile")!.addEventListener("change", e => {
  const input = e.target as HTMLInputElement;
  if (input.files && input.files[0]) importData(input.files[0]);
  input.value = "";
});

document.getElementById("search")!.addEventListener("input", () => applyFilters());
document.getElementById("priceFilter")!.addEventListener("change", () => applyFilters());
document.getElementById("openNow")!.addEventListener("change", () => applyFilters());

document.getElementById("cats")!.addEventListener("click", e => {
  const el = (e.target as HTMLElement).closest(".cat") as HTMLElement | null;
  if (el && el.dataset.cat) toggleCat(el.dataset.cat);
});

document.getElementById("placesList")!.addEventListener("change", e => {
  jumpTo((e.target as HTMLSelectElement).value);
});

document.getElementById("btnHomeLocate")!.onclick = locateHome;
document.getElementById("btnHomeClear")!.onclick = clearHome;
document.getElementById("btnCloseRoute")!.onclick = closeRoute;

document.addEventListener("click", e => {
  const el = (e.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
  if (!el || !el.dataset.act) return;
  const id = el.dataset.id || "";
  switch (el.dataset.act) {
    case "nav":
      navigateTo(id);
      break;
    case "home":
      toggleHome(id);
      break;
    case "save":
      savePopup(id);
      break;
    case "del":
      delPopup(id);
      break;
    case "review":
      addReview(id);
      break;
  }
});

Object.keys(CATS).forEach(k => (state.categoryVisible[k] = true));
load();
buildSidebar();
renderAll();
