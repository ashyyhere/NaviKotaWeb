import {test} from "node:test";
import assert from "node:assert/strict";
import {bounds,category,combine,deepQuery,fromOSM,fromOverture} from "./deep-core.ts";
import type {Place} from "../src/types.ts";
import {grid} from "../src/lib/harvest.ts";

test("48 uncapped deep grids query all object types and Hindi names",()=>{
  const cells=grid(bounds,8,6);
  assert.equal(cells.length,48);
  for(const b of cells){
    const q=deepQuery(b);
    for(const kw of ["nwr","name:hi","tiffin","library","medical","pharmacy","salon","residency","out body center;"]) assert.ok(q.includes(kw));
  }
});

test("all 11 classes and geographic exclusions",()=>{
  const cases=[
    ["Alpha","library","library"],["Student Villa","dormitory","stay"],
    ["Hair Studio","hairdresser","salon"],["Meds","pharmacy","medical"],
    ["Gate","station","area"],["Book Shop","books","shop"],["Centre","prep_school","coaching"],
    ["CBT Centre","school","testcentre"],["Coffee","cafe","cafe"],["कचौरी","","streetfood"],["Rasoi","restaurant","restaurant"]
  ];
  for(const [n,k,c] of cases)assert.equal(category(n,k),c);
  assert.equal(category("Green Tower",""),undefined);
  assert.equal(fromOSM({type:"node",id:1,tags:{name:"Clinic"},lat:25.29,lon:75.81}),undefined);
  const row={id:"abc",name:"Corner",kind:"coffee_shop",lat:25.13,lng:75.88};
  assert.equal(fromOverture(row)?.cat,"cafe");
  assert.equal(fromOverture({...row,status:"permanently_closed"}),undefined);
});

test("35 m, aliases, repeated source IDs and curated data",()=>{
  const a:Place={id:"a",lat:25.15,lng:75.83,cat:"stay",name:"Shree New Krishna Mess Center",
    images:["a"],messDetails:{monthlyPrice:3200}};
  const b:Place={id:"b",osmId:"b",lat:25.15031,lng:75.83,cat:"stay",name:"Krishna Mess Kota",images:["b"],phones:["123"]};
  const merged=combine([a],[b]);
  assert.equal(merged.length,1);
  assert.deepEqual(merged[0].images,["a","b"]);
  assert.equal(merged[0].messDetails?.monthlyPrice,3200);
  assert.deepEqual(combine(merged,[b]),merged);
  assert.equal(combine([a],[{...b,lat:25.15032}]).length,2);
});
