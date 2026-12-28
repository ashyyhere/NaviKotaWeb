import { enrich } from "./harvest";
import type { LatLng, Place } from "../types";
import { IMG_DEFAULT, SEED_IMGS, dishImage } from "../categories";
import { SEEDS } from "../data/places";

export const STORE_KEY = "kota_map_pois_v3";
export const HOME_KEY = "kota_map_home";
export const THEME_KEY = "navikota.theme";

export const state = {
  pois: [] as Place[],
  homeId: null as string | null,
  categoryVisible: {} as Record<string, boolean>,
  editMode: false,
  addMode: false,
  userPos: null as { lat: number; lng: number; acc: number } | null,
  destination: null as Place | null,
  following: false,
  tracking: false,
  priceFilter: "any" as number | "any",
  openOnly: false,
  selected: null as string | null
};

const seeds = new Map(SEEDS.map(p => [p.id, p]));

export function syncRates(p: Place): void {
  const r = p.messPricing;
  if (r) p.messDetails = {
    monthlyPrice:r.monthly, dietPrice:r.perDiet, mealsIncluded:r.meals,
    tiffinAvailable:r.tiffin, dietType:r.diet === "Non-Veg" ? undefined : r.diet
  };
}

export function normalize(p: Place): Place {
  const seed = seeds.get(p.id);
  if (!Array.isArray(p.famousDishes) && seed?.cat === p.cat) {
    p.famousDishes = seed.famousDishes;
    p.dishSuggested = seed.dishSuggested;
  }
  for (const key of ["dishes", "famousDishes"] as const) {
    if (Array.isArray(p[key])) p[key] = p[key].filter(d => typeof d === "string" && d.trim());
    else delete p[key];
  }
  if (seed?.cat === p.cat) {
    p.menuStatus ??= p.menu && JSON.stringify(p.menu)!==JSON.stringify(seed.menu) ? "Local edit" : seed.menuStatus;
    if(seed.osmId && !p.osmId){
      p.hours ||= seed.hours;
      p.tags ??= seed.tags;
    }
    p.sourceUrl ??= seed.sourceUrl;
    p.illustration ??= seed.illustration;
    p.photoCredit ??= seed.photoCredit;
    p.tags ??= seed.tags;
    p.osmId ??= seed.osmId;
    p.menu ??= seed.menu;
    p.images ??= seed.images;
    p.communityTag ??= seed.communityTag;
    if (!p.messPricing) p.messDetails ??= seed.messDetails;
  }
  if (Array.isArray(p.images)) p.images = p.images.filter(x => typeof x === "string" && /^https?:\/\//i.test(x));
  else delete p.images;
  if (Array.isArray(p.menu)) {
    p.menu = p.menu.filter(g => typeof g?.category === "string" && Array.isArray(g.items))
      .map(g => ({...g, items:g.items.filter(i => typeof i?.name === "string")}));
  } else delete p.menu;
  const d = p.messDetails;
  if (d && typeof d === "object") p.messPricing = {
    ...p.messPricing, monthly:d.monthlyPrice, perDiet:d.dietPrice, meals:d.mealsIncluded,
    tiffin:d.tiffinAvailable, diet:d.dietType ?? (p.messPricing?.diet === "Non-Veg" ? "Non-Veg" : undefined)
  };
  const rates = p.messPricing;
  if (!rates || typeof rates !== "object" || Array.isArray(rates)) delete p.messPricing;
  else {
    for (const key of ["monthly", "perDiet"] as const) {
      if (!Number.isFinite(rates[key]) || rates[key]! <= 0) delete rates[key];
    }
    if (!Array.isArray(rates.meals)) delete rates.meals;
  }
  syncRates(p);
  p.img = p.img || "";
  p.hours = p.hours || "";
  p.open = p.open !== false;
  p.price = typeof p.price === "number" ? p.price : 0;
  p.rating = typeof p.rating === "number" ? p.rating : null;
  p.ratingCount = p.ratingCount || 0;
  p.reviews = Array.isArray(p.reviews) ? p.reviews : [];
  enrich(p);
  if(!p.img && !p.images && !p.illustration)
    p.img=SEED_IMGS[p.id] || dishImage(p.dishes,p.name) || IMG_DEFAULT[p.cat] || "";
  return p;
}

export function newPlaceId(): string {
  return "m" + crypto.getRandomValues(new Uint32Array(4)).join("-");
}

export function homePoi(): Place | null {
  return state.pois.find(p => p.id === state.homeId) || null;
}

export function originPos(): LatLng | null {
  if (state.userPos) return { lat: state.userPos.lat, lng: state.userPos.lng };
  const hp = homePoi();
  return hp ? { lat: hp.lat, lng: hp.lng } : null;
}

// Large releases can exceed browser storage quotas. Unchanged seeds are rebuilt on load.
const baseline=new Map<string,string>();
export function save(): void {
  if(state.pois.length<1000){
    localStorage.setItem(STORE_KEY,JSON.stringify(state.pois));
    return;
  }
  const edits=state.pois.filter(p=>baseline.get(p.id)!==JSON.stringify(p));
  localStorage.setItem(STORE_KEY,JSON.stringify(edits));
}

export function load(): void {
  if(SEEDS.length>=1000){
    for(const seed of SEEDS)baseline.set(seed.id,JSON.stringify(normalize(structuredClone(seed))));
  }
  let stored: Place[] | null = null;
  try {
    stored = JSON.parse(localStorage.getItem(STORE_KEY) || "");
  } catch {
    stored = null;
  }
  if (!Array.isArray(stored) || !stored.length) {
    state.pois = SEEDS.map(s => normalize({ ...s }));
  } else {
    const existing = new Set(stored.map(p => p.id));
    SEEDS.forEach(s => {
      if (!existing.has(s.id)) stored!.push(normalize({ ...s }));
    });
    stored.forEach(normalize);
    state.pois = stored;
  }

  state.homeId = localStorage.getItem(HOME_KEY) || null;

  save();
}
