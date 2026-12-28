import type { Place } from "../types.js";

export type Box = [number, number, number, number];
export const kota: Box = [25.07,75.76,25.28,75.94];
export const inside = (p: Pick<Place,"lat"|"lng">, [s,w,n,e]:Box) =>
  p.lat>=s && p.lat<=n && p.lng>=w && p.lng<=e;

export function grid([s,w,n,e]:Box, rows=Math.ceil((n-s)/.04), cols=Math.ceil((e-w)/.041)):Box[] {
  const boxes:Box[] = [];
  for(let i=0;i<rows;i++) for(let j=0;j<cols;j++){
    const dy=(n-s)/rows, dx=(e-w)/cols;
    boxes.push([Math.max(s,s+i*dy-.0004), Math.max(w,w+j*dx-.0004),
      Math.min(n,s+(i+1)*dy+.0004),Math.min(e,w+(j+1)*dx+.0004)]);
  }
  return boxes;
}

const selectors = [
  '["amenity"~"^(restaurant|cafe|fast_food|food_court|ice_cream|pub|bar|canteen)$"]',
  '["shop"~"^(bakery|confectionery|pastry|tea|coffee|beverages|deli)$"]',
  '["street_vendor"="yes"]','["food"="yes"]','["cuisine"]',
  '[~"^(name|name:hi|name:en|alt_name|brand|operator)$"~"mess|tiffin|bhojnalaya|dhaba|kachori|poha|chai|momos?|roll|chaat|juice|shake|thali|चाय|मेस|ढाबा|कचौरी|भोजनालय",i]'
];
export function query(box:Box) {
  return `[out:json][timeout:60][bbox:${box.join(",")}];(${selectors.map(s=>"nwr"+s+";").join("")});out body center;`;
}

export interface Element {
  type:string; id:number; tags?:Record<string,string>;
  lat?:number; lon?:number; center?:{lat:number;lon:number};
}

export function parse(x:Element):Place|undefined {
  const t=x.tags || {}, lat=x.center?.lat ?? x.lat, lng=x.center?.lon ?? x.lon;
  if(lat==null || lng==null || !inside({lat,lng},kota)) return;
  const id=`osm-${x.type}-${x.id}`;
  const title=t.name || t["name:hi"] || t["name:en"] || t.brand;
  const name=title || "Unnamed "+(t.amenity || t.shop || t.cuisine || "food stall").replaceAll("_"," ");
  const label=[name,t.amenity,t.shop,t.cuisine].join(" ");
  const cat=/\bmess\b|tiffin|मेस/i.test(label)?"stay":/cafe|coffee|chai|\btea\b|चाय/i.test(label)?"cafe":
    /restaurant|dhaba|canteen|bhojnalaya|pub|\bbar\b|ढाबा/i.test(label)?"restaurant":"streetfood";
  const file=t.wikimedia_commons || t.image || "";
  const image=/^File:/i.test(file)?commons(file.slice(5)):/^https?:\/\//i.test(t.image)?t.image:undefined;
  return {id,osmId:id,cat,name,lat,lng,tags:t,hours:t.opening_hours,
    images:image?[image]:undefined,sourceUrl:`https://www.openstreetmap.org/${x.type}/${x.id}`,
    notes:[t["name:hi"],t.cuisine,t["addr:street"],t["addr:suburb"],t.phone||t["contact:phone"],"© OpenStreetMap contributors"].filter(Boolean).join(" · ")};
}

function commons(file:string) {
  return "https://commons.wikimedia.org/wiki/Special:FilePath/"+encodeURIComponent(file.replaceAll(" ","_"))+"?width=1200";
}
const profiles:[RegExp,string,string,string][]=[
  [/kunafa/i,"Desserts","Classic Kunafa:140|Pistachio Kunafa:180","Kanafeh.jpg"],
  [/petha/i,"Sweets","Agra Petha:40|Kesar Petha:55","Petha.jpg"],
  [/gajak/i,"Sweets","Til Gajak:50|Peanut Chikki:35","Gajak.jpg"],
  [/dairy/i,"Drinks","Sweet Lassi:45|Masala Chaas:25","Lassi.jpg"],
  [/kachori|कचौरी/i,"Snacks","Dal Kachori:20|Pyaaz Kachori:30|Samosa:20","Kota Kachori.jpg"],
  [/poha/i,"Breakfast","Poha:25|Jalebi:30","Poha, a snack.jpg"],
  [/momo/i,"Momos","Steamed Momos:60|Tandoori Momos:100","Momos in plate.jpg"],
  [/dosa|idli|south.indian/i,"Breakfast","Masala Dosa:80|Idli Sambar:50","Masala Dosa.jpg"],
  [/pizza/i,"Pizza","Margherita Pizza:150|Garlic Bread:90","Pizza-3007395.jpg"],
  [/burger/i,"Burgers","Aloo Tikki Burger:70|Fries:60","Cheeseburger.jpg"],
  [/biryani/i,"Rice","Veg Biryani:130|Raita:30","Hyderabadi Chicken Biryani.jpg"],
  [/roll|sandwich/i,"Quick bites","Paneer Roll:80|Grilled Sandwich:60","Grilled cheese sandwich.jpg"],
  [/chai|\btea\b|चाय/i,"Tea break","Masala Chai:15|Bun Maska:35","Masala Chai.JPG"],
  [/sweet|namkeen|petha|gajak|confectionery|mithai/i,"Sweets","Jalebi:35|Gulab Jamun:25","Jalebi 2.jpg"],
  [/baker|pastry|cake|dessert|waffle/i,"Bakery","Chocolate Pastry:70|Brownie:90","Chocolate cake.jpg"],
  [/juice|shake|beverages/i,"Drinks","Mosambi Juice:50|Banana Shake:60","Orange juice 1.jpg"],
  [/ice.cream|kulfi/i,"Desserts","Kulfi:40|Vanilla Scoop:60","Kulfi.jpg"],
  [/chinese|noodle/i,"Chinese","Hakka Noodles:90|Fried Rice:90","Hakka Noodles.jpg"],
  [/mess|tiffin|stay|thali|मेस/i,"Meals","Veg Thali:80|Dal Rice:60","Indian Thali.jpg"],
  [/cafe|coffee/i,"Café","Cold Coffee:80|Grilled Sandwich:70","Cappuccino at Sightglass Coffee.jpg"],
  [/restaurant|dhaba|north.indian|ढाबा/i,"Meals","Dal Tadka:110|Roti:12|Veg Thali:100","Indian Thali.jpg"],
  [/.*/,"Snacks","Samosa:20|Aloo Chaat:40","Pani Puri.jpg"]
];
export function enrich(p:Place):Place {
  if(!["restaurant","streetfood","stay","cafe"].includes(p.cat)) return p;
  if(p.cat==="stay" && !p.messPricing && !p.messDetails && !/mess|tiffin|bhojnalaya|मेस|भोजनालय/i.test(p.name)) return p;
  const terms=[p.famousDishes?.join(" "),p.tags?.cuisine,p.name.split(" · ")[0],p.tags?.shop,p.cat].join(" ");
  const [,category,menu,file]=profiles.find(([pattern])=>pattern.test(terms))!;
  if(!p.menu) {
    const items=menu.split("|").map((line,i)=>{
      const [name,price]=line.split(":");
      return {name,price:"₹"+price,isFamous:i===0};
    });
    p.menu=[{category,items}];
    p.menuStatus="Estimated Menu";
    if(!p.famousDishes?.length) {
      p.famousDishes=[items[0].name];
      p.dishSuggested=true;
    }
  }
  p.illustration ??= commons(file);
  for(const section of p.menu) for(const item of section.items) {
    if(item.price || p.menuStatus==="Local edit" || p.menuStatus==="Verified") continue;
    const prices:[RegExp,number][]=[
      [/kachori|samosa|poha|jalebi/i,25],[/chai|tea\b/i,20],[/coffee|shake|juice/i,70],
      [/dosa|momo|roll|pav bhaji|sandwich|burger|chole|litti|thali/i,80],
      [/pizza|biryani|mutton|handi|kebab|butter chicken/i,180],
      [/roti|naan/i,20],[/dal|paneer|rice|noodles|pasta|ramen/i,110],
      [/cake|pastry|brownie|ice cream|kulfi/i,75]
    ];
    const amount=prices.find(([re])=>re.test(item.name))?.[1] ?? (p.cat==="streetfood"?45:90);
    item.price="~₹"+amount;
    item.estimated=true;
    p.menuStatus="Estimated Menu";
  }
  return p;
}

function clean(name:string) {
  return name.toLowerCase().split(/[·(—]/)[0].replace(/[^\p{L}\p{M}\d]+/gu," ").trim();
}
export function similar(a:string,b:string) {
  const x=clean(a),y=clean(b);
  if(!x || !y || x.startsWith("unnamed") || y.startsWith("unnamed")) return false;
  if(x===y) return true;
  const tokens=new Set(x.split(" ")), other=new Set(y.split(" "));
  const overlap=[...tokens].filter(t=>other.has(t)).length;
  if(overlap>=2 && overlap/Math.max(tokens.size,other.size)>=.75) return true;
  if(Math.abs(x.length-y.length)>3 || Math.min(x.length,y.length)<5) return false;
  let row=Array.from({length:y.length+1},(_,i)=>i);
  for(let i=0;i<x.length;i++){
    const next=[i+1];
    for(let j=0;j<y.length;j++) next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+Number(x[i]!==y[j])));
    row=next;
  }
  return row[y.length]<=Math.max(x.length,y.length)*.18;
}

export function merge(base:Place[], incoming:Place[]):Place[] {
  const result=new Map(base.map(p=>[p.id,p]));
  const ids=new Map(base.map(p=>[p.osmId||p.id,p.id]));
  const bins=new Map<string,Set<string>>();
  const cell=(v:number)=>Math.floor(v*2000);
  function index(p:Place) {
    const key=cell(p.lat)+","+cell(p.lng);
    if(!bins.has(key)) bins.set(key,new Set());
    bins.get(key)!.add(p.id);
  }
  base.forEach(index);
  for(const p of incoming){
    const osm=p.osmId||p.id;
    let match=ids.get(osm), distance=45;
    if(!match) for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
      for(const id of bins.get((cell(p.lat)+i)+","+(cell(p.lng)+j))||[]){
        const q=result.get(id)!;
        const d=Math.hypot((p.lat-q.lat)*111195,(p.lng-q.lng)*111195*Math.cos((q.lat+p.lat)*Math.PI/360));
        if(d<=distance && similar(q.name,p.name)){match=id;distance=d;}
      }
    }
    const old=match?result.get(match):undefined;
    const combined=old?{...p,...old,lat:p.lat,lng:p.lng,approximate:false,
      osmId:osm,tags:{...old.tags,...p.tags},hours:p.hours||old.hours,
      sourceUrl:old.sourceUrl || p.sourceUrl,
      images:[...new Set([...(old.images||[]),...(p.images||[])])]}:p;
    result.set(combined.id,combined);
    ids.set(osm,combined.id);
    index(combined);
  }
  return [...result.values()];
}

let nextRequest=0;
function wait(ms:number,signal:AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve,reject)=>{
    const stop=()=>{clearTimeout(timer);reject(signal.reason);};
    const timer=setTimeout(()=>{signal.removeEventListener("abort",stop);resolve();},ms);
    signal.addEventListener("abort",stop,{once:true});
  });
}
export async function request(url:string,signal:AbortSignal,body?:string,log=console.warn) {
  for(let attempt=0;;attempt++){
    const slot=Math.max(Date.now(),nextRequest);
    nextRequest=slot+(body?6500:5000);
    await wait(slot-Date.now(),signal);
    let delay=3000*2**attempt+Math.random()*1000;
    try {
      const response=await fetch(url,{
        ...(typeof window==="undefined"?{headers:{"User-Agent":"NaviKota/1.0 (Kota student map; local directory enrichment)"}}:{}),
        signal:AbortSignal.any([signal,AbortSignal.timeout(110000)]),
        ...(body?{method:"POST",body:new URLSearchParams({data:body})}:{})});
      const retry=response.headers.get("retry-after");
      if(retry) delay=Math.max(delay,Number(retry)*1000 || Date.parse(retry)-Date.now() || 0);
      if(response.status===429) delay=Math.max(delay,60000);
      if(!response.ok) throw Error("HTTP "+response.status);
      const json=await response.json();
      if(json.remark || json.error || (body && !Array.isArray(json.elements))) throw Error(json.remark || json.error?.info || "Incomplete response");
      return json;
    } catch(error) {
      signal.throwIfAborted();
      const code=(error as {cause?:{code?:string}}).cause?.code;
      if(code==="ENOTFOUND" || (attempt>=1 && code==="UND_ERR_CONNECT_TIMEOUT")) throw error;
      if(attempt>=4) throw error;
      log(`${error} · retry ${attempt+1}/4 in ${Math.ceil(delay/1000)}s`);
      await wait(delay,signal);
    }
  }
}
export async function scan(bounds:Box,signal:AbortSignal,progress:(message:string)=>void,
  read:(box:Box)=>Promise<Element[]>=async box=>(await request("https://overpass-api.de/api/interpreter",signal,query(box),progress)).elements) {
  const found=new Map<string,Place>();
  const queue=grid(bounds).map(box=>({box,depth:0}));
  for(let i=0;i<queue.length;i++){
    signal.throwIfAborted();
    const {box,depth}=queue[i];
    progress(`Zone ${i+1}/${queue.length} · ${found.size} mapped`);
    try {
      const rows=await read(box);
      for(const row of rows){
        const p=parse(row);
        if(p && inside(p,bounds)) found.set(p.id,p);
      }
    } catch(error){
      signal.throwIfAborted();
      if(depth>=3 || !/timeout|timed out|504|memory|incomplete/i.test(String(error))) throw error;
      queue.push(...grid(box,2,2).map(box=>({box,depth:depth+1})));
    }
  }
  return [...found.values()];
}
