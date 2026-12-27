// Run from the repository root with Node 22.18+.
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { createHash } from "node:crypto";
import { enrich, kota, merge, query, request, scan, similar } from "../src/lib/harvest.ts";
import type { Place } from "../src/types.ts";

const offline=process.argv.includes("--offline");
const refresh=process.argv.includes("--refresh");
const signal=new AbortController().signal;
const cache=".kota-cache";
const log=(s:string)=>console.log(new Date().toISOString(),s);
const read=async (file:string)=>JSON.parse(await readFile(file,"utf8"));
async function atomic(path:string,value:unknown) {
  await writeFile(path+".tmp",JSON.stringify(value,null,2)+"\n");
  await rename(path+".tmp",path);
}
async function cached(url:string,body?:string) {
  const key=createHash("sha256").update(url+(body||"")).digest("hex");
  const path=cache+"/"+key+".json";
  if(!refresh){
    try {
      const hit=await read(path);
      if(Date.now()-hit.time<7*86400000) return hit.data;
    } catch { /* absent or invalid cache */ }
  }
  const data=await request(url,signal,body,log);
  await atomic(path,{time:Date.now(),data});
  return data;
}

interface Photo {
  title:string;
  imageinfo?:{thumburl?:string;descriptionurl:string;mime:string}[];
}

function attach(p:Place,page:Photo) {
  const info=page.imageinfo?.[0];
  if(!info?.thumburl || !info.descriptionurl || !/^image\/(jpeg|png|webp)$/.test(info.mime)) return false;
  const clean=(s:string)=>s.replace(/\b(kota|rajasthan|india|panoramio)\b/gi," ")
    .replace(/\bkishore? sagar(?: talab|, jag mandir)?\b/i,"Kishore Sagar").trim();
  const name=clean(p.name.split(/[·(—]/)[0]);
  const title=clean(page.title.replace(/^File:/,"").replace(/\.[^.]+$/,"").replace(/_/g," "));
  if(name.length<4 || !similar(name,title)) return false;
  p.images=[info.thumburl,...(p.images||[]).filter(url=>url!==info.thumburl)];
  p.photoCredit=info.descriptionurl;
  return true;
}

async function photos(path:string,places:Place[]){
  await mkdir(cache,{recursive:true});
  const pending=new Set(places.filter(p=>!p.img && !p.photoCredit &&
    !p.images?.some(url=>!url.includes("wikimedia.org")) && !/^Unnamed /i.test(p.name)));
  const initial=pending.size;
  const areas=new Map<string,Place[]>();
  for(const p of pending){
    // The farthest corner of a 0.05 degree cell in Kota is under 3.8 km away.
    const center=(v:number)=>((Math.floor(v*20)+.5)/20).toFixed(3);
    const key=center(p.lat)+"|"+center(p.lng);
    if(!areas.has(key)) areas.set(key,[]);
    areas.get(key)!.push(p);
  }
  const jobs:{key:string;params:Record<string,string>;pins:Place[]}[]=[];
  for(const [key,pins] of areas) jobs.push({key,pins,params:{
    generator:"geosearch",ggscoord:key,ggsradius:"4000",ggsnamespace:"6",ggslimit:"50"
  }});
  // One paginated title index instead of hundreds of per-pin search requests.
  if(initial) jobs.push({key:"Kota titles",pins:[...pending],params:{
    generator:"search",gsrsearch:'intitle:Kota Rajasthan',gsrnamespace:"6",gsrlimit:"50"
  }});
  const resume=cache+"/photo-queue.json";
  const deferred=new Set<string>(refresh?[]:await read(resume).catch(()=>[]));
  jobs.sort((a,b)=>Number(deferred.has(a.key))-Number(deferred.has(b.key)));
  let failures=0, streak=0, completed=0;
  log(`Commons: ${initial} candidates in ${areas.size} areas. ${places.filter(p=>p.photoCredit).length} previous matches retained.`);
  for(const [i,job] of jobs.entries()){
    if(!pending.size) break;
    log(`Batch ${i+1}/${jobs.length} · ${job.key} · ${initial-pending.size} new photos`);
    let more:Record<string,string>|undefined;
    let failed=false;
    do {
      const params=new URLSearchParams({action:"query",format:"json",formatversion:"2",prop:"imageinfo",
        iiprop:"url|mime",iiurlwidth:"1200",maxlag:"5",...job.params,...more});
      let result;
      try {
        result=await cached("https://commons.wikimedia.org/w/api.php?"+params);
      } catch(error) {
        log(`Deferred ${job.key}: ${String(error)}`);
        deferred.delete(job.key);
        deferred.add(job.key);
        failures++;
        streak++;
        failed=true;
        break;
      }
      const pages:Photo[]=result.query?.pages||[];
      for(const p of job.pins){
        if(pending.has(p) && pages.some(page=>attach(p,page))){
          await atomic(path,places);
          pending.delete(p);
          log("Matched "+p.name);
        }
      }
      more=result.continue;
    } while(more && job.pins.some(p=>pending.has(p)));
    if(!failed){deferred.delete(job.key);streak=0;completed++;}
    await atomic(resume,[...deferred]);
    if(streak>=3) {log("Commons unavailable across three batches. Cooling down until the next run.");break;}
  }
  log(`Commons: ${initial-pending.size} new photos, ${pending.size} unmatched, ${failures} deferred batches, ${jobs.length-completed-failures} unprocessed. All pins retained.`);
  const food=places.filter(p=>p.menu?.length);
  log(`Food directory: ${food.filter(p=>p.photoCredit).length}/${food.length} Commons venue matches. ${food.filter(p=>p.illustration).length} have illustrative fallback URLs.`);
}

async function run(){
  const path="data/places.json";
  const seeds:Place[]=await read(path);
  if(!offline && process.argv.includes("--photos-only")) return photos(path,seeds);
  const sectors:Place[]=await read("data/sectors.json");
  const byId=new Map(seeds.map(p=>[p.id,p]));
  for(const p of sectors) byId.set(p.id,{...p,...byId.get(p.id)});
  let places=[...byId.values()];
  if(!offline){
    await mkdir(cache,{recursive:true});
    const osm=await scan(kota,signal,log,async box=>{
      log("Overpass "+box.join(","));
      return (await cached("https://overpass-api.de/api/interpreter",query(box))).elements;
    });
    places=merge(places,osm);
    log(`${osm.length} unique OSM objects processed`);
  }
  for(const p of places){
    if(p.cat==="stay" && /mess|tiffin/i.test(p.name)) p.communityTag ??= "Local mess";
    if(p.menu?.length && !p.menuStatus) p.menuStatus=p.dishSuggested?"Estimated Menu":"Curated";
    enrich(p);
  }
  if(new Set(places.map(p=>p.id)).size!==places.length) throw Error("Duplicate IDs");
  await atomic(path,places);
  log(`Saved ${places.length} pins and ${places.filter(p=>p.menu?.length).length} menus to ${path}`);
  if(!offline && !process.argv.includes("--skip-photos")){
    await photos(path,places);
  }
}
run().catch(error=>{console.error("Harvest interrupted. Last successful save retained.",error);process.exitCode=1;});
