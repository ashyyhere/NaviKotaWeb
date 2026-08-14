# TODO

## High priority
- [ ] Verify live at a Cloudflare Pages URL (dev deploy) and confirm geolocation + Google Maps links work on HTTPS
- [ ] Improve seed accuracy — walk the city (or use Google Maps) and fix pin coords; prefer dragging in app + Export, or edit `data/places.json` directly
- [ ] Verify fare estimates against real Auto/Rapido/Uber prices and tune the constants in `src/lib/geo.ts`

## Nice to have
- [ ] Show walking path on the map (OSRM public API) instead of a straight line
- [ ] Search-as-you-type suggestions dropdown
- [ ] Distance-sorted "near me" list using live location
- [ ] Place "notes" rendered as markdown-ish line breaks
- [ ] Dark-mode / light-mode toggle
- [ ] PWA: manifest + service worker for offline use
- [ ] Screenshot for README

## Data
- [x] CBT centres with real addresses (21 added: Viable Solutions, DKD, Parikalak, Rajrani Tower, Interstellar, Bits N Bytes, Ginger Labs, MIMT, Digital Desk, Phoenix, A4, Shiv Jyoti, Allen labs)
- [ ] Verify/refine coordinates for the Ranpur (RIICO) and airport-area pins — still approximate
- [ ] More hostels / PG / messes with verified addresses
- [ ] Hospitals & 24x7 pharmacies with real hours
- [ ] Coaching campus names that are missing (PW, Aakash NEXT, etc.)

## Known issues
- [ ] Leaflet `dragging.enable()/disable()` is used instead of `setDraggable` for type-safety; verify drag mode still toggles correctly in the browser
- [ ] Google Maps "Open in Google Maps" link uses `travelmode=driving` only — consider adding a walking mode option
