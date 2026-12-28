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


## City-wide harvest

Use Node 22.18+ and run `npm run harvest:deep`, then `npm run build`. This command is separate from normal deploys. It installs DuckDB under .kota-cache/deep on first use and reads public Overture Places GeoParquet from S3. DuckDB may read many remote file headers. Time and data volume depend on connectivity. The script also scans 48 overlapping Overpass cells, subdividing timed-out cells. All 11 categories are supported.

- Rerun after an interruption. Successful cells and the Overture query are cached in .kota-cache/deep. Keep that directory and data/.harvest-progress.json together. A partial run saves eligible results and exits with an error so missing sources are visible.
- `--refresh` refreshes the open sources. `--skip-osm`, `--skip-overture`, and `--skip-google` select sources. Pass options after npm's double dash. `npm run harvest:deep -- --offline` merges only data/sectors.json and data/directory.json.
- Set KOTA_OVERTURE_FILE to a local Places parquet file or OVERTURE_RELEASE to a release ID. The default comes from Overture STAC.
- GOOGLE_PLACES_API_KEY in a local .env enables optional Text Search. There are 112 searches across 16 areas plus pagination. Set quotas first. Only exempt IDs are kept in the ignored progress file. Completed searches are skipped even with --refresh. Live Google links still require the separate Pages secret.
- A listing is not proof of operation. Source links and IDs are retained. Never mark an estimated menu or approximate sector pin verified by inference. Use verifiedOn only for a dated manual check. Review noisy matches and source licensing before publication. [Overture attribution](https://overturemaps.org/attribution/) and [OSM attribution](https://www.openstreetmap.org/copyright).

Run `npm run test:harvest` to check classifiers, radius matching, grid coverage and subdivision. The older food-only harvest uses the shared expanded bounds and its own cache.

