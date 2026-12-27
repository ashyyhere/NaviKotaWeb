import places from "../../data/places.json" with {type:"json"};
import { similar } from "../../src/lib/harvest.ts";

// Only look up known seed IDs. Never accept arbitrary queries or return the key.
export async function onRequestPost({request,env}) {
  const reply = (url=null) => Response.json({url},{headers:{"Cache-Control":"no-store"}});
  const origin=new URL(request.url);
  if(request.headers.get("Origin")!==origin.origin) return new Response(null,{status:403});
  const pin=places.find(p=>p.id===origin.searchParams.get("id"));
  if(!env.GOOGLE_PLACES_API_KEY || !pin || /^Unnamed /i.test(pin.name)) return reply();
  try {
    const response=await fetch("https://places.googleapis.com/v1/places:searchText",{
      method:"POST",signal:AbortSignal.timeout(7000),
      headers:{"Content-Type":"application/json","X-Goog-Api-Key":env.GOOGLE_PLACES_API_KEY,
        "X-Goog-FieldMask":"places.displayName,places.location,places.googleMapsLinks.photosUri"},
      body:JSON.stringify({textQuery:pin.name+", Kota, Rajasthan, India",languageCode:"en",
        locationRestriction:{rectangle:{low:{latitude:25.08,longitude:75.77},high:{latitude:25.27,longitude:75.93}}}})
    });
    if(!response.ok) return reply();
    const {places:results=[]}=await response.json();
    const matches=results.filter(p=>p.googleMapsLinks?.photosUri && p.location &&
      similar(pin.name,p.displayName?.text||"") &&
      Math.hypot((pin.lat-p.location.latitude)*111195,(pin.lng-p.location.longitude)*100700)<(pin.approximate?1000:350));
    if(matches.length===1){
      const link=new URL(matches[0].googleMapsLinks.photosUri);
      if(link.protocol==="https:" && ["www.google.com","maps.google.com","maps.app.goo.gl"].includes(link.hostname)) return reply(link.href);
    }
  } catch { /* The client retains a direct Google Maps search. */ }
  return reply();
}
