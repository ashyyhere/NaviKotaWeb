import type { Place,CatKey } from "../src/types.ts";
import { hav } from "../src/lib/geo.ts";
import { inside, similar, parse, type Box, type Element } from "../src/lib/harvest.ts";

export const bounds:Box=[25.07,75.76,25.28,75.94];
const words:Record<CatKey,string>={
  testcentre:"cbt|exam|test cent(er|re)|ion digital|iON zone|परीक्षा",
  library:"library|reading|study|abhyas|pathshala|gyan|पुस्तकालय|लाइब्रेरी|अध्ययन",
  stay:"hostel|residency|pg|paying guest|mess|tiffin|bhojnalaya|bhawan|niwas|boys|girls|tower|homes|villa|छात्रावास|हॉस्टल|मेस|टिफिन|भोजनालय|निवास",
  salon:"salon|barber|parlour|parlor|unisex|beauty|hair|सैलून|पार्लर",
  medical:"medical|pharma|chemist|hospital|clinic|doctor|dental|diagnostic|मेडिकल|दवा|अस्पताल|क्लिनिक",
  coaching:"allen|resonance|motion|career point|bansal|akash|aakash|pw|physics wallah|unacademy|reliable|sarvottam|vibrant|coaching|classes|institute|academy|school|college|कोचिंग|क्लासेस|विद्यालय",
  cafe:"cafe|café|coffee|chai|tea|sutta|tapri|bakery|bakers|cake|pastry|waffle|bistro|lounge|roasters|चाय|कैफे|बेकरी",
  streetfood:"kachori|samosa|poha|momos?|chaat|pani puri|golgappa|roll|sandwich|pav bhaji|dosa|idli|vada|maggi|noodles|burger|shawarma|juice|shake|lassi|kulfi|falooda|nashta|corner|point|stall|thela|कचौरी|समोसा|पोहा|चाट|जूस|मिठाई",
  restaurant:"restaurant|dhaba|kitchen|biryani|handi|family|darbar|rasoi|thali|dining|foods|zaika|tandoor|punjabi|south indian|chinese|ढाबा|रेस्टोरेंट|रसोई",
  shop:"mart|store|stationery|book|shop|किराना|स्टोर|किताब|दुकान",
  area:"park|landmark|junction|museum|fort|garden|चौराहा|उद्यान"
};
const tags:Record<string,string>={
  amenity:"restaurant|food_court|canteen|fast_food|ice_cream|pub|bar|cafe|library|college|university|school|prep_school|training|pharmacy|clinic|hospital|doctors|dentist|marketplace|bus_station",
  tourism:"hostel|guest_house|museum|attraction|viewpoint",building:"dormitory",residential:"student",
  office:"educational_institution",shop:".+",street_vendor:"yes",food:"yes",cuisine:".+",
  leisure:"park|garden",railway:"station",place:"suburb|neighbourhood|locality",historic:"fort|monument|memorial",
  healthcare:".+"
};
export function deepQuery(box:Box){
  const filters=Object.entries(tags).map(([k,v])=>`nwr["${k}"~"^(${v})$"];`);
  filters.push(`nwr[~"^(name|name:hi|name:en|alt_name|brand|operator)$"~"${Object.values(words).join("|")}",i];`);
  return `[out:json][timeout:90][bbox:${box.join(",")}];(${filters.join("")});out body center;`;
}
const rules=Object.entries(words).map(([key,re])=>[key,new RegExp(re,"iu")] as const);
export function category(name:string,kind:string):CatKey|undefined{
  const k=kind.toLowerCase().replaceAll("_"," ");
  const n=name.toLowerCase().replace(/[._-]/g," ");
  if(/\bcbt\b|exam cent|test cent|ion digital|परीक्षा/.test(n+" "+k)) return "testcentre";
  if(/library|reading room|self study|लाइब्रेरी|पुस्तकालय/.test(n+" "+k))return "library";
  if(/hostel|dormitory|guest house|\bmess\b|tiffin|paying guest|हॉस्टल|मेस/.test(n+" "+k)||k==="student")return "stay";
  if(/pharmac|medical|clinic|doctor|dentist|health|hospital|diagnostic/.test(k))return "medical";
  if(/beauty|hair|salon|barber/.test(k))return "salon";
  if(/education|training|school|college|university|tutor/.test(k))return "coaching";
  if(/cafe|coffee|bakery|tea shop|confectionery|pastry|^tea$/.test(k))return "cafe";
  if(/fast food|ice cream|juice|snack|street vendor|beverage|deli/.test(k))return "streetfood";
  if(/restaurant|food court|canteen|dining|eatery|pub|^bar$/.test(k))return "restaurant";
  if(/market|store|shopping|retail|stationery|books|convenience|mobile|electronics|grocery|supermarket/.test(k))return "shop";
  if(/park|attraction|monument|museum|station|landmark|suburb|neighbourhood|garden|viewpoint|memorial|^fort$/.test(k))return "area";
  // Broad terms are discovery hints, not enough to call a tower a hostel or a point a stall.
  if(/^(hotel|motel|apartment|housing|residential)$/.test(k))return;
  const hint=n.replace(/\b(point|corner|tower|homes|villa|family|boys|girls|bhawan|niwas|gyan|exam)\b/g," ");
  for(const [cat,re] of rules){
    if(cat==="coaching" && /career point/.test(n))return "coaching";
    if(!re.test(hint))continue;
    if(cat==="stay" && !/residency|\bp\s*g\b|bhojnalaya|छात्रावास|भोजनालय|टिफिन/.test(hint))continue;
    if(cat==="cafe" && /team|teacher|steel|chair|chain/.test(hint))continue;
    if(cat==="coaching" && /bank|cash|kashmir/.test(hint))continue;
    if(cat==="coaching" && hint.includes("pw") && !/\bpw\b/.test(hint))continue;
    return cat as CatKey;
  }
}
export function fromOSM(x:Element){
  const t=x.tags||{},name=t.name||t["name:en"]||t["name:hi"]||t.brand;
  if(!name)return;
  const p=parse(x);
  if(!p || !inside(p,bounds))return;
  const cat=category(name,[t.amenity,t.shop,t.tourism,t.building,t.office,t.leisure,t.place,t.historic,t.railway,t.residential,t.healthcare&&"healthcare"].filter(Boolean).join(" ").trim())
    || (t.shop?"shop":t.street_vendor==="yes"?"streetfood":t.food==="yes"||t.cuisine?"restaurant":undefined);
  if(!cat)return;
  return {...p,cat,sourceIds:[p.id],phones:[t.phone,t["contact:phone"]].filter(Boolean)};
}
export interface OvertureRow {id:string;name:string;lat:number;lng:number;kind:string;address?:string;phone?:string;website?:string;status?:string}
export function fromOverture(row:OvertureRow):Place|undefined{
  if(!row.name?.trim()||!row.id||!inside(row,bounds)||/permanently_closed|^closed$/i.test(row.status||""))return;
  const cat=category(row.name,row.kind||"");
  if(!cat)return;
  const id="overture-"+row.id;
  return {id,name:row.name,lat:row.lat,lng:row.lng,cat,sourceIds:[id],notes:row.address,
    phones:row.phone?[row.phone]:[],tags:{overture:row.kind,...row.phone?{phone:row.phone}:{},...row.website?{website:row.website}:{}},
    sourceUrl:"https://explore.overturemaps.org/?id="+encodeURIComponent(row.id)};
}

const normalized=(s:string)=>s.toLowerCase().normalize("NFKC").split(/[·(—]/)[0]
  .replace(/[^\p{L}\p{M}\d]+/gu," ").replace(/\b(kota|the|new|shree|sri|shri|center|centre|point)\b/g," ").replace(/\s+/g," ").trim();
const food=(p:Place)=>["cafe","streetfood","restaurant"].includes(p.cat);
const unique=(a:string[])=>[...new Set(a.filter(Boolean))];
export function combine(base:Place[],incoming:Place[]){
  const rows=new Map<string,Place>(), ids=new Map<string,string>(), cells=new Map<string,Set<string>>();
  const cell=(v:number)=>Math.floor(v*2000);
  function put(p:Place){
    rows.set(p.id,p);
    for(const id of [p.id,p.osmId,...p.sourceIds||[]])if(id)ids.set(id,p.id);
    const key=cell(p.lat)+","+cell(p.lng);
    if(!cells.has(key))cells.set(key,new Set());
    cells.get(key)!.add(p.id);
  }
  base.forEach(put);
  for(const p of incoming){
    let match=ids.get(p.id), best=35;
    const name=normalized(p.name);
    if(!match && name)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const key=(cell(p.lat)+i)+","+(cell(p.lng)+j);
      for(const id of cells.get(key)||[]){
        const q=rows.get(id)!;
        if(q.cat!==p.cat && !(food(q)&&food(p)))continue;
        const d=1000*hav(p.lat,p.lng,q.lat,q.lng);
        if(d<=best && similar(name,normalized(q.name))){match=id;best=d;}
      }
    }
    const old=match?rows.get(match):undefined;
    if(!old){put(p);continue;}
    const geo=old.osmId&&!p.osmId?old:p;
    if(old.id===p.id && !p.osmId && !p.id.startsWith("overture-"))continue;
    const preferred=old.menuStatus==="Estimated Menu" && p.menu && p.menuStatus!=="Estimated Menu"?p:old;
    put({...old,lat:geo.lat,lng:geo.lng,approximate:geo.approximate,osmId:p.osmId||old.osmId,
      sourceIds:unique([...old.sourceIds||[],p.id,...p.sourceIds||[]]),
      tags:{...old.tags,...p.tags},phones:unique([...old.phones||[],old.tags?.phone||"",...p.phones||[],p.tags?.phone||""]),
      hours:p.hours||old.hours,notes:old.notes||p.notes,sourceUrl:old.sourceUrl||p.sourceUrl,
      images:unique([...old.images||[],...p.images||[]]),menu:preferred.menu||p.menu,
      menuStatus:preferred.menuStatus||p.menuStatus,famousDishes:preferred.famousDishes||p.famousDishes,
      messDetails:old.messDetails||p.messDetails,messPricing:old.messPricing||p.messPricing});
  }
  return [...rows.values()];
}
