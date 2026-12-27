# NaviKota

> A map-guide to Kota, the coaching city. Find coachings, hostels, genuine food spots, CBT centres, libraries & more — with dish-level search, live tracking, and auto/cab fares.

[![Live Demo](https://img.shields.io/badge/Open%20NaviKota-navikota.pages.dev-a388ee?style=for-the-badge&logo=cloudflarepages&logoColor=white)](https://navikota.pages.dev)
[![GitHub Repo](https://img.shields.io/badge/GitHub-NaviKotaWeb-000000?style=for-the-badge&logo=github&logoColor=white)](https://github.com/ashyyhere/NaviKotaWeb)
[![Report Bug](https://img.shields.io/badge/Report-Bug-ff6b6b?style=for-the-badge&logo=github&logoColor=white)](https://github.com/ashyyhere/NaviKotaWeb/issues)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffdc58?style=for-the-badge)](LICENSE)

---

## What You Can Do

- **Search by Food or Place (`⌘K` / Search bar)** — Type a dish like `burger`, `biryani`, `momos`, `kachori`, `dosa`, or `ramen` to find the best spots in Kota, or search any coaching, hostel, or CBT centre.
- **11 Categories** — Filter the map by Coaching, Restaurant, Cafe & Chai, Street Food, Salon, Shop, CBT Centre, Medical, Hostel & Mess, Library & Study, or Area / Landmark.
- **Live Tracking & Fares** — See your live location, distance, walking/auto ETA, and estimated **Auto / Rapido / Uber fares**, plus a one-tap *Open in Google Maps* link.
- **Set as Home** — Pin your hostel or PG as **Home (★)** to use it as your default starting point.
- **Customize Your Map** — Add your own places, edit hours/notes, drag pins to exact spots, and export/import your saved map anytime.

---

made by **ashyy** with <3

## Kota food data

Use Node 22.18+ from the repository root. Normal Vite builds use the checked-in data and make no harvesting requests.

- `npm run harvest` scans the city and enriches the directory. Allow several minutes or longer for Commons requests.
- `npm run harvest -- --skip-photos` saves the mapped directory without waiting for Commons.
- `npm run harvest -- --photos-only` resumes optional photo enrichment without repeating Overpass. Each successful photo match is saved immediately.
- `npm run harvest -- --offline` merges the sector listings and generates starter menus without network access.
- `npm run harvest -- --refresh` ignores the seven-day response cache in `.kota-cache/`. Retry interrupted runs without this flag.
- `npm run test:harvest` exercises the grid, subdivision, matching and menu logic. Run `npm run build` after harvesting to regenerate the TypeScript data and single HTML file.

The 5 × 4 grid covers 25.0800–25.2700 N and 75.7700–75.9300 E, with overlap. Requests are sequential. Failed requests back off and honor Retry-After. Incomplete or timed-out zones subdivide. Unresolved failures stop publication and preserve the previous JSON. This is an additive directory. Removed OSM listings need manual review.

Edit data/sectors.json for new listings with stable IDs. Existing data/places.json entries take priority on reruns. Sector coordinates are area references, often shared by several shops. Check the listing link before travelling. At high zoom, tap a shared count to choose a pin. OSM matches use a 45 m radius and name similarity. Merges keep curated details and take mapped coordinates and hours. OSM metadata stays in tags. Map data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright).

Starter prices are estimates, not quotes. Verified indicates a checked menu snapshot. Community tags may describe the category and do not imply a vote. Nearby Commons images require a title match. Wikimedia illustrations are representative. Check the linked file page for license and attribution before reusing photographs.

In Food, choose **Scan entire area** to search the visible Kota bounds. **Auto-scan on pan** repeats this on map movement. Save individual results or all current matches, including updates to existing pins. Export JSON to back up local edits.

### On-demand photos

Open a pin and select **More photos**. This sends its coordinates to Wikipedia and Panoramax for article images and nearby street imagery. Google Maps search works without a key. These previews and Google links are temporary and excluded from exports.

For direct Google gallery links, enable Places API (New) and configure GOOGLE_PLACES_API_KEY as a Cloudflare Pages secret. Deploy the functions directory alongside dist using Pages Functions. Plain static hosting and Vite preview retain the search fallback. The optional server lookup uses billable Text Search for known seed IDs. Restrict the key to Places API (New), set quotas and rate-limit POST /api/venue-photos before enabling it publicly. Never put the secret in a VITE_ variable.

