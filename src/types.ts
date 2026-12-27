export type CatKey =
  | "coaching"
  | "restaurant"
  | "cafe"
  | "streetfood"
  | "salon"
  | "shop"
  | "testcentre"
  | "medical"
  | "stay"
  | "library"
  | "area";

export interface Review {
  n: string;
  s: number;
  t: string;
  d: string;
}

export interface MessPricing {
  monthly?: number;
  perDiet?: number;
  meals?: string[];
  tiffin?: boolean;
  sundaySpecial?: string;
  diet?: "Pure Veg" | "Veg" | "Non-Veg";
}

export interface Place {
  id: string;
  cat: CatKey;
  name: string;
  lat: number;
  lng: number;
  notes?: string;
  famousDishes?: string[];
  dishSuggested?: boolean;
  messPricing?: MessPricing;
  dishes?: string[];
  hours?: string;
  open?: boolean;
  price?: number;
  rating?: number | null;
  ratingCount?: number;
  reviews?: Review[];
  img?: string;
}

export interface Category {
  label: string;
  color: string;
  letter: string;
}

export interface LatLng {
  lat: number;
  lng: number;
}
