import {test} from "node:test";
import assert from "node:assert/strict";
import {grid,kota,inside,merge,parse,scan,query,enrich} from "../src/lib/harvest.ts";
import type {Place} from "../src/types.ts";

test("overlapping city coverage and uncapped query",()=>{
  const boxes=grid(kota,8,6);
  assert.equal(boxes.length,48);
  for(let i=0;i<=210;i++) for(let j=0;j<=180;j++){
    const p={lat:(25070+i)/1000,lng:(75760+j)/1000};
    assert(boxes.some(box=>inside(p,box)));
  }
  assert.match(query(kota),/out body center;/);
});

test("overlap, retries via subdivision, no result limit",async()=>{
  const rows=Array.from({length:650},(_,id)=>({type:"node",id,lat:25.14,lon:75.84,tags:{food:"yes"}}));
  let calls=0;
  const places=await scan([25.13,75.83,25.15,75.85],new AbortController().signal,()=>{},async()=>{
    if(!calls++) throw Error("timeout");
    return rows;
  });
  assert.equal(calls,5);
  assert.equal(merge([],places).length,650);
});

test("45m match retains curation and adopts OSM tags and geometry",()=>{
  const local:Place={id:"seed",cat:"stay",name:"Punjabi Mess · Talwandi",lat:25.14,lng:75.84,
    messDetails:{monthlyPrice:4400},images:["https://example.com/photo"],menu:[{category:"Meals",items:[{name:"Thali",price:"₹90"}]}]};
  const osm=parse({type:"way",id:123,center:{lat:25.1404,lon:75.84},
    tags:{name:"Panjabi Mess",opening_hours:"24/7","name:hi":"मेस",delivery:"yes"}})!;
  const result=merge([local],[osm,osm]);
  assert.equal(result.length,1);
  assert.equal(result[0].lat,osm.lat);
  assert.equal(result[0].hours,"24/7");
  assert.equal(result[0].tags?.delivery,"yes");
  assert.deepEqual(result[0].menu,local.menu);
  assert.deepEqual(result[0].images,local.images);
  assert.equal(merge([local],[{...osm,lat:25.14041}]).length,2);
});

test("relation centers and generated prices",()=>{
  const p=enrich(parse({type:"relation",id:200,center:{lat:25.18,lon:75.86},tags:{cuisine:"momos"}})!);
  assert.equal(p.menuStatus,"Estimated Menu");
  assert.match(p.menu![0].items[0].name,/Momos/);
  assert.ok(p.illustration);
});
