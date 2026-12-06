import type { CatKey, Category } from "./types";

export const CATS: Record<CatKey, Category> = {
  coaching: { label: "Coaching", color: "#c5a3e8", letter: "C" },
  restaurant: { label: "Restaurant", color: "#e6977f", letter: "R" },
  cafe: { label: "Cafe & Chai", color: "#f4c06a", letter: "K" },
  streetfood: { label: "Street Food", color: "#ff8a5b", letter: "F" },
  salon: { label: "Salon", color: "#93d4bd", letter: "H" },
  shop: { label: "Shop", color: "#8fb3e0", letter: "S" },
  testcentre: { label: "CBT Centre", color: "#d9a7cd", letter: "T" },
  medical: { label: "Medical", color: "#e07b8a", letter: "M" },
  stay: { label: "Hostel & Mess", color: "#aab0e8", letter: "B" },
  library: { label: "Library & Study", color: "#7dd3fc", letter: "L" },
  area: { label: "Area / Landmark", color: "#8b93a1", letter: "A" }
};

export const PRICE_LBL = ["Free", "₹", "₹₹", "₹₹₹", "₹₹₹₹"];

export const cm = (file: string): string =>
  "https://commons.wikimedia.org/wiki/Special:FilePath/" +
  encodeURIComponent(file.replace(/ /g, "_")) +
  "?width=640";

export const SEED_IMGS: Record<string, string> = {
  s4: cm("Kota Railway station.jpg"),
  s5: cm("Kishore-Sagar-Lake kota.jpg"),
  s7: cm("Chambal-Garden-Kota.jpeg"),
  s8: cm("Seven wonders.jpg"),
  s17: cm("Kishore Sagar, Jag mandir.jpg"),
  s18: cm("Chambal River meander.jpg"),
  s39: cm("Kota Kachori.jpg"),
  s40: cm("Kota Kachori.jpg"),
  s41: cm("Kota Kachori.jpg"),
  s48: cm("North indian thali at a restaurant.jpg"),
  s1: cm("Kota City of Rajasthan View.jpg"),
  s13: cm("Kota City of Rajasthan View.jpg")
};

export const IMG_DEFAULT: Partial<Record<CatKey, string>> = {
  restaurant: cm("North indian thali at a restaurant.jpg"),
  cafe: cm("Masala Chai.JPG"),
  streetfood: cm("Kota Kachori.jpg"),
  area: cm("Kota City of Rajasthan View.jpg")
};

const DISH_IMGS: [string, string][] = [
  ["burger", cm("Cheeseburger.jpg")],
  ["biryani", cm("Hyderabadi Chicken Biryani.jpg")],
  ["momo", cm("Momos in plate.jpg")],
  ["pizza", cm("Pizza-3007395.jpg")],
  ["dosa", cm("Masala Dosa.jpg")],
  ["kachori", cm("Kota Kachori.jpg")],
  ["poha", cm("Poha, a snack.jpg")],
  ["chole", cm("Chole Bhature.JPG")],
  ["dal baati", cm("Dal Bati Churma.jpg")],
  ["ramen", cm("Shoyu ramen, at Kanda, Tokyo (2014).jpg")],
  ["noodle", cm("Hakka Noodles.jpg")],
  ["pani puri", cm("Pani Puri.jpg")],
  ["sandwich", cm("Grilled cheese sandwich.jpg")],
  ["kulfi", cm("Kulfi.jpg")],
  ["cake", cm("Chocolate cake.jpg")],
  ["cheesecake", cm("Cheesecake.jpg")],
  ["coffee", cm("Cappuccino at Sightglass Coffee.jpg")],
  ["chai", cm("Masala Chai.JPG")],
  ["jalebi", cm("Jalebi 2.jpg")],
  ["sweets", cm("Indian sweets.jpg")]
];

export function dishImage(dishes?: string[], name = ""): string | undefined {
  const hay = ((dishes || []).join(" ") + " " + name).toLowerCase();
  for (const [key, url] of DISH_IMGS) {
    if (hay.includes(key)) return url;
  }
  return undefined;
}
