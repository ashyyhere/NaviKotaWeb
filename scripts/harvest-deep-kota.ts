import { readFile,writeFile,rename,mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify,parseEnv } from "node:util";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { bounds,combine,deepQuery,fromOSM,fromOverture,type OvertureRow } from "./deep-core.ts";
import { enrich,grid,request,type Box,type Element } from "../src/lib/harvest.ts";
import type { Place } from "../src/types.ts";

const flag=(s:string)=>process.argv.includes("--"+s);
const offline=flag("offline"), refresh=flag("refresh");
const cache=".kota-cache/deep";
const stateFile="data/.harvest-progress.json";
const path="data/places.json";
const hash=(v:string)=>createHash("sha256").update(v).digest("hex");
const log=(msg:string)=>console.log(new Date().toISOString(),msg);
const read=async <T>(file:string):Promise<T>=>JSON.parse(await readFile(file,"utf8"));
async function atomic(file:string,value:unknown){
  await writeFile(file+".tmp",JSON.stringify(value,null,2)+"\n");
  await rename(file+".tmp",file);
}
async function optional<T>(file:string,empty:T){
  try{return await read<T>(file);}catch(e){if((e as NodeJS.ErrnoException).code==="ENOENT")return empty;throw e;}
}
type Progress={completed:Record<string,string>;split:string[];release?:string;google:Record<string,string[]>};
const progress=await optional<Progress>(stateFile,{completed:{},split:[],google:{}});
const checkpoint=()=>atomic(stateFile,progress);
const signal=new AbortController().signal;
const placesFile:Place[]=await read(path);
let places=placesFile;
const failures:string[]=[];
await mkdir(cache,{recursive:true});
const envFile=await readFile(".env","utf8").catch((e:NodeJS.ErrnoException)=>{if(e.code==="ENOENT")return "";throw e});
const env={...parseEnv(envFile),...process.env};
async function stage(label:string,work:()=>Promise<void>){
  try{await work();}catch(e){
    const err=e as Error;
    failures.push(label);
    console.warn(label,"incomplete:",err.message,(err.cause as NodeJS.ErrnoException)?.code||"");
  }
}
async function cached<T>(key:string,work:()=>Promise<T>):Promise<T>{
  const id=hash(key), file=cache+"/"+id+".json";
  if(!refresh && progress.completed[id]){
    const hit=await optional<T|null>(file,null);
    if(hit!==null)return hit;
  }
  const result=await work();
  await atomic(file,result);
  progress.completed[id]=new Date().toISOString();
  await checkpoint();
  return result;
}
async function retry<T>(work:()=>Promise<T>){
  for(let i=0;;i++){
    try{return await work();}
    catch(e){
      if(i>=3 || /ENOENT|ENOTFOUND|Cannot find module|Binder Error|Parser Error/.test(String(e)))throw e;
      const delay=Math.max(4000*2**i,(e as Error & {delay?:number}).delay||0);
      log(`Retry ${i+1}/3 in ${Math.ceil(delay/1000)}s`);
      await sleep(delay+Math.random()*900);
    }
  }
}

async function overture(){
  const local=env.KOTA_OVERTURE_FILE;
  const release=local?"local":env.OVERTURE_RELEASE || (!refresh && progress.release) ||
    (await request("https://stac.overturemaps.org/catalog.json",signal,undefined,log)).latest;
  if(!local && !/^\d{4}-\d\d-\d\d\.\d+$/.test(release))throw Error("Invalid Overture release");
  if(!local)progress.release=release;
  log("Overture "+release);
  const source=local || `s3://overturemaps-us-west-2/release/${release}/theme=places/type=place/*.parquet`;
  const sql=`SET threads=4; SET memory_limit='1GB';
    ${local?"":"INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2'; SET http_retries=4;"}
    SELECT id, names."primary" AS name, bbox.ymin AS lat, bbox.xmin AS lng,
      concat_ws(' ',basic_category,taxonomy."primary",array_to_string(taxonomy.hierarchy,' ')) AS kind,
      addresses[1].freeform AS address, phones[1] AS phone, websites[1] AS website, operating_status AS status
    FROM read_parquet('${source.replaceAll("'","''")}')
    WHERE bbox.xmin BETWEEN 75.76 AND 75.94 AND bbox.ymin BETWEEN 25.07 AND 25.28
      AND names."primary" IS NOT NULL AND coalesce(confidence,1)>0`;
  const rows=await cached<OvertureRow[]>(sql,async()=>{
    if(local && local.endsWith(".json"))return read<OvertureRow[]>(local);
    const require=createRequire(resolve(cache,"runner.cjs"));
    try{require.resolve("@duckdb/node-api");}catch{
      if(!process.env.npm_execpath)throw Error("Use npm run harvest:deep to bootstrap DuckDB");
      log("Installing DuckDB in the private harvest cache");
      // DuckDB publishes revision suffixes such as -r.1, excluded by npm's @1 range.
      await promisify(execFile)(process.execPath,[process.env.npm_execpath,"install","--prefix",cache,"--no-save","--no-audit","--no-fund","@duckdb/node-api@latest"]);
    }
    const {DuckDBInstance}=require("@duckdb/node-api");
    const db=await DuckDBInstance.create(":memory:");
    const conn=await db.connect();
    try {
      return await retry(async()=>{
        const reader=await conn.runAndReadAll(sql);
        return reader.getRowObjects() as OvertureRow[];
      });
    } finally {conn.closeSync(); db.closeSync();}
  });
  const valid=rows.map(fromOverture).filter((p):p is Place=>!!p);
  places=combine(places,valid);
  log(`Overture: ${rows.length} rows, ${valid.length} eligible. ${places.length} total`);
}

async function overpass(){
  const backup="https://overpass.private.coffee/api/interpreter";
  let endpoint="https://overpass-api.de/api/interpreter";
  async function fetchCell(q:string){
    try{
      return await request(endpoint,signal,q,log);
    }catch(error){
      const code=(error as {cause?:{code?:string}}).cause?.code;
      if(endpoint===backup || !code || !["UND_ERR_CONNECT_TIMEOUT","ETIMEDOUT","ECONNRESET","ENOTFOUND","EAI_AGAIN","ECONNREFUSED"].includes(code))throw error;
      endpoint=backup;
      log(`Connection failed (${code}). Retrying this cell via ${endpoint}`);
      return request(endpoint,signal,q,log);
    }
  }
  const queue=grid(bounds,8,6).map(box=>({box,depth:0}));
  let failuresInRow=0, missed=0;
  const seen=new Set<string>();
  for(let i=0;i<queue.length;i++){
    const {box,depth}=queue[i];
    const q=deepQuery(box);
    const split=()=>queue.push(...grid(box,2,2).map(child=>({box:child,depth:depth+1})));
    if(progress.split.includes(hash(q))){split();continue;}
    log(`Overpass ${i+1}/${queue.length} · ${seen.size} unique · ${box.map(x=>x.toFixed(4))}`);
    try {
      const rows=await cached<Element[]>(q,async()=>{
        const res=await fetchCell(q);
        return res.elements.map(({type,id,lat,lon,center,tags}:Element)=>({type,id,lat,lon,center,tags}));
      });
      const pins:Place[]=[];
      for(const row of rows){
        const p=fromOSM(row);
        if(!p || seen.has(p.id))continue;
        pins.push(p);
        seen.add(p.id);
      }
      places=combine(places,pins);
      failuresInRow=0;
    } catch(e){
      if(depth<3 && /timed? ?out|memory|504|incomplete/i.test(String(e))){
        progress.split.push(hash(q));await checkpoint();split();continue;
      }
      missed++;
      if(++failuresInRow>=2 || (e as Error & {cause?:NodeJS.ErrnoException}).cause?.code==="ENOTFOUND")throw e;
      console.warn("Cell deferred",String(e));
    }
  }
  if(missed)throw Error(`${missed} cells deferred`);
}

async function google(key:string){
  const zones=["Talwandi","Rajeev Gandhi Nagar","Indra Vihar","Jawahar Nagar","Mahaveer Nagar I","Mahaveer Nagar II","Mahaveer Nagar III","Vigyan Nagar","Gumanpura","Kunhadi","Landmark City","Coral Park","Dadabari","Station Road","Nayapura","Borkhera"];
  const topics=["mess","boys hostel","girls hostel","reading library","street food","cafe","restaurant"];
  for(const zone of zones)for(const topic of topics){
    const textQuery=`${topic} in ${zone}, Kota, Rajasthan, India`;
    if(progress.google[textQuery])continue;
    log("Google ID lookup · "+textQuery);
    const ids=new Set<string>();
    let pageToken:string|undefined;
    do {
      const page=await retry(async()=>{
        await sleep(1500);
        const res=await fetch("https://places.googleapis.com/v1/places:searchText",{
          method:"POST",signal:AbortSignal.timeout(30000),
          headers:{"Content-Type":"application/json","X-Goog-Api-Key":key,"X-Goog-FieldMask":"places.id,nextPageToken"},
          body:JSON.stringify({textQuery,pageSize:20,pageToken,locationRestriction:{rectangle:{
            low:{latitude:bounds[0],longitude:bounds[1]},high:{latitude:bounds[2],longitude:bounds[3]}}}})
        });
        if(!res.ok)throw Object.assign(Error("Google HTTP "+res.status),{delay:Number(res.headers.get("retry-after"))*1000});
        return await res.json();
      });
      for(const p of page.places||[])if(p.id)ids.add(p.id);
      pageToken=page.nextPageToken;
    }while(pageToken);
    progress.google[textQuery]=[...ids];
    await checkpoint();
  }
  log(`${new Set(Object.values(progress.google).flat()).size} distinct Google IDs retained privately`);
}

for(const file of ["data/sectors.json","data/directory.json"])places=combine(places,await read<Place[]>(file));
if(!offline){
  if(!flag("skip-overture"))await stage("Overture",overture);
  if(!flag("skip-osm"))await stage("Overpass",overpass);
  if(env.GOOGLE_PLACES_API_KEY && !flag("skip-google"))await stage("Google IDs",()=>google(env.GOOGLE_PLACES_API_KEY!));
  else log("Google ID lookup skipped");
}
for(const p of places)enrich(p);
const counts:Record<string,number>={};
for(const p of places)counts[p.cat]=(counts[p.cat]||0)+1;
if(places.length<placesFile.length || places.some(p=>!p.id||!p.name||!Number.isFinite(p.lat)||!Number.isFinite(p.lng)))throw Error("Validation failed; refusing publication");
await atomic(path,places);
log(`${places.length} total · ${places.length-placesFile.length} additions · ${places.filter(p=>p.verifiedOn).length} dated manual checks`);
console.table(counts);
if(failures.length){console.warn("Partial coverage. Rerun to resume:",failures.join(", "));process.exitCode=1;}

