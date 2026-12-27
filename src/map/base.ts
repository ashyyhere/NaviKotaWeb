import L from "leaflet";

type Camera = { center: [number, number]; zoom: number };
interface VectorMap {
  jumpTo(camera: Camera): void;
  resize(): void;
  remove(): void;
  once(event: string, callback: () => void): void;
}
type Renderer = new (options: Camera & {
  container: HTMLElement; style: string; interactive: false; attributionControl: false
}) => VectorMap;

let library: Promise<Renderer> | undefined;
function loadRenderer(): Promise<Renderer> {
  return library ??= new Promise<Renderer>((resolve, reject) => {
    const script = document.createElement("script");
    // Browser distribution embeds its worker as a blob.
    script.src = "https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.1/dist/maplibre-gl.js";
    script.crossOrigin = "anonymous";
    script.onload = () => {
      const ctor = (window as Window & {maplibregl?: {Map: Renderer}}).maplibregl?.Map;
      if (ctor) resolve(ctor);
      else reject();
    };
    script.onerror = reject;
    document.head.append(script);
  });
}

export function initBase(map: L.Map): void {
  const picker = document.querySelector<HTMLSelectElement>("#base-style")!;
  const credits = document.getElementById("attrib")!;
  const osm = credits.innerHTML;
  const tiles = L.layerGroup().addTo(map);
  const host = document.getElementById("vector")!;
  let vector: VectorMap | undefined;
  let version = 0;
  const camera = (): Camera => {
    const {lat,lng} = map.getCenter();
    // MapLibre uses a 512px world at zoom zero, Leaflet uses 256px.
    return {center:[lng,lat], zoom:map.getZoom()-1};
  };
  map.on("move", () => vector?.jumpTo(camera()));
  map.on("resize", () => vector?.resize());
  const carto = (style: string) => L.tileLayer(
    `https://{s}.basemaps.cartocdn.com/${style}/{z}/{x}/{y}@2x.png`,
    {maxNativeZoom:19, maxZoom:21, subdomains:"abcd"}
  );
  async function change() {
    const current = ++version;
    const style = picker.value;
    vector?.remove();
    vector = undefined;
    host.hidden = true;
    tiles.clearLayers();
    credits.innerHTML = osm + ' · <a href="https://carto.com/attributions">CARTO</a>';
    if (style === "hybrid") {
      tiles.addLayer(L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {maxNativeZoom:19,maxZoom:21}));
      tiles.addLayer(L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
        {maxNativeZoom:18,maxZoom:21}));
      tiles.addLayer(carto("dark_only_labels"));
      credits.innerHTML += ' · <a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9">Esri, Maxar, Earthstar Geographics</a>';
      return;
    }
    const fallback = () => {
      tiles.addLayer(carto(style === "dark" ? "dark_all" : "rastertiles/voyager"));
      credits.append(" · Retina");
    };
    if (!window.WebGL2RenderingContext) return fallback();
    let ready = false;
    const fail = () => {
      if (current !== version || ready) return;
      ++version;
      vector?.remove();
      vector = undefined;
      host.hidden = true;
      fallback();
    };
    const timeout = window.setTimeout(fail, 12000);
    try {
      const MapGL = await loadRenderer();
      if (current !== version) return;
      host.hidden = false;
      vector = new MapGL({...camera(), container:host, interactive:false, attributionControl:false,
        style:"https://tiles.openfreemap.org/styles/" + style});
      vector.once("load", () => {
        if (current !== version) return;
        ready = true;
        clearTimeout(timeout);
        credits.innerHTML = osm + ' · <a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a>';
      });
    } catch {
      library = undefined;
      fail();
    }
  }
  picker.onchange = change;
  picker.value = document.documentElement.dataset.theme === "dark" ? "dark" : "liberty";
  void change();
}
