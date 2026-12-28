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

export interface MenuItem {
  name: string;
  price?: string;
  estimated?: boolean;
  isFamous?: boolean;
  isVeg?: boolean;
}
export interface MenuSection { category: string; items: MenuItem[] }
export interface MessDetails {
  monthlyPrice?: number;
  dietPrice?: number;
  mealsIncluded?: string[];
  tiffinAvailable?: boolean;
  dietType?: "Pure Veg" | "Veg" | "Veg & Non-Veg";
}

export interface MessPricing {
  monthly?: number;
  perDiet?: number;
  meals?: string[];
  tiffin?: boolean;
  sundaySpecial?: string;
  diet?: "Pure Veg" | "Veg" | "Non-Veg" | "Veg & Non-Veg";
}

export interface Place {
  id: string;
  cat: CatKey;
  name: string;
  lat: number;
  lng: number;
  notes?: string | null;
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
  images?: string[];
  menu?: MenuSection[];
  communityTag?: string;
  approximate?: boolean;
  sourceUrl?: string;
  osmId?: string;
  sourceIds?: string[];
  phones?: string[];
  verifiedOn?: string;
  tags?: Record<string,string>;
  menuStatus?: "Estimated Menu" | "Verified" | "Curated" | "Local edit";
  illustration?: string;
  photoCredit?: string;
  messDetails?: MessDetails;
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
