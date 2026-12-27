import type { Place } from "../types";
import { similar } from "../lib/harvest";

export function photoSources(p: Place, panel: HTMLElement) {
  const root=panel.querySelector<HTMLElement>(".photo-sources")!;
  const button=root.querySelector("button")!;
  const results=root.querySelector("div")!;
  const maps=root.querySelector("a")!;
  maps.href="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(p.name+", Kota, Rajasthan");
  function tile(label:string, url:string, source:string) {
    const link=document.createElement("a");
    link.href=source;
    link.target="_blank";
    link.rel="noopener noreferrer";
    link.textContent=label+" ↗";
    const image=new Image();
    image.alt=label;
    image.referrerPolicy="no-referrer";
    image.onerror=()=>image.remove();
    image.src=url;
    link.prepend(image);
    results.append(link);
  }
  async function google(){
    if(!/^https?:$/.test(location.protocol)) return;
    const response=await fetch("/api/venue-photos?id="+encodeURIComponent(p.id),{
      method:"POST",signal:AbortSignal.timeout(9000),cache:"no-store"});
    if(!response.ok || !response.headers.get("content-type")?.includes("application/json")) return;
    const {url}=await response.json();
    if(url && /^https:\/\/(www\.google\.com|maps\.google\.com|maps\.app\.goo\.gl)\//.test(url)){
      maps.href=url;
      maps.textContent="Google Maps photos ↗";
    }
  }
  async function wiki(){
    const params=new URLSearchParams({action:"query",format:"json",formatversion:"2",origin:"*",
      generator:"geosearch",ggscoord:`${p.lat}|${p.lng}`,ggsradius:"1500",ggslimit:"50",
      prop:"pageimages",piprop:"thumbnail",pithumbsize:"900",pilicense:"free",pilimit:"50"});
    const r=await fetch("https://en.wikipedia.org/w/api.php?"+params,{signal:AbortSignal.timeout(10000)});
    const data=await r.json();
    if(!r.ok || data.error) throw Error("Wikipedia");
    for(const page of data.query?.pages||[]){
      if(!similar(p.name,page.title.replace(/, Kota$/i,"")) || !page.thumbnail?.source?.startsWith("https://upload.wikimedia.org/")) continue;
      tile("Wikipedia · "+page.title,page.thumbnail.source,"https://en.wikipedia.org/?curid="+page.pageid);
    }
  }
  async function street(){
    const params=new URLSearchParams({place_position:`${p.lng},${p.lat}`,place_distance:"35",limit:"5"});
    const r=await fetch("https://api.panoramax.xyz/api/search?"+params,{signal:AbortSignal.timeout(10000)});
    if(!r.ok) throw Error("Panoramax");
    const data=await r.json();
    for(const item of data.features||[]){
      const url=item.assets?.thumb?.href || item.assets?.sd?.href;
      if(!url?.startsWith("https://") || !item.id) continue;
      const credit=item.properties?.["providers"]?.[0]?.name || item.properties?.["photographer"] || item.properties?.["author"];
      tile("Nearby street · Panoramax"+(credit?" · "+credit:""),url,
        "https://panoramax.xyz/#pic="+encodeURIComponent(item.id));
      break;
    }
  }
  button.onclick=async()=>{
    button.disabled=true;
    button.textContent="Looking…";
    results.replaceChildren();
    const requests=await Promise.allSettled([wiki(),street(),google()]);
    const unavailable=requests.slice(0,2).some(r=>r.status==="rejected");
    if(!results.childElementCount) results.textContent=unavailable?
      "Some sources are unavailable. Try the Maps link.":"No extra previews here. Try the Maps link.";
    button.textContent="Retry photos";
    button.disabled=false;
  };
}
