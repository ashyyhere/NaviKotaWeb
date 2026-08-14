# NaviKota

> A map-guide to Kota, the coaching city. Coachings, hostels, food, CBT centres, medical & more — with live tracking and fares.

NaviKota is a small, self-contained map app built with [Leaflet](https://leafletjs.com) + TypeScript + [Vite](https://vitejs.dev). It starts with ~120 seeded places around Kota (21 CBT centres, Allen's campuses, hostels, food, medical & more) and lets you search, filter, review, edit, drag, and navigate between them — entirely client-side, no server.

**Live demo:** _https://navikota.pages.dev_ (when deployed)

---

## Features

- **8 categories** — Coaching, Restaurant, Salon, Shop, CBT Centre, Medical, Hostel & Mess, Area/Landmark — each with a coloured pin
- **⌘K command palette** — one search over names, categories, notes & price, plus quick commands (track, add, drag, filters, export…) with `↑↓`/`↵`/`tab` keyboard control
- **Filters** — price range (Free → ₹₹₹₹) and open/closed status
- **Live tracking** — shows your position + accuracy circle, auto-follows as you move
- **Navigate** — straight-line distance, walking/auto ETA, and approximate **Auto / Rapido / Uber fares**, with an *Open in Google Maps* link
- **Set as Home** — gold ★ pin used as the default origin when tracking is off
- **Reviews** — local reviews stored per place + Google rating/listing link
- **Open/Closed + hours + price range** per place, editable
- **Images** — seeded from Wikimedia Commons, or paste any image URL per place
- **Edit everything** — rename, recategorise, drag pins into place, add, delete
- **Export / Import** — full data (places + home) as JSON, backed up in `localStorage`

## Project structure

```
src/
├── categories.ts        # category labels, colours, letters, default images
├── types.ts             # Place, Review, Category, CatKey
├── main.ts              # boot + event wiring
├── styles.css           # the design system (dark/light, lilac accent)
├── lib/
│   ├── geo.ts           # haversine distance, fares, formatting
│   └── store.ts         # state + localStorage load/save/merge
├── map/
│   └── map.ts           # Leaflet init, pins, markers, filters, route line, user dot
├── location/
│   └── location.ts      # geolocation watch
├── route/
│   └── route.ts         # route badge, distance/ETA/fares, Google Maps link
├── ui/
│   ├── html.ts          # escaping + star helpers
│   └── ui.ts            # detail panel, ⌘K palette, layer chips, theme, commands
└── data/
    └── places.ts        # GENERATED — seed places (from data/places.json)
data/
└── places.json          # source of truth for the seed places
scripts/
└── build-data.mjs       # turns data/places.json into src/data/places.ts
```

## Developing

<details>
<summary>How to run locally</summary>

Requires [Node.js](https://nodejs.org) (see `.nvmrc`).

```sh
npm install      # install dependencies
npm run dev      # regenerate data + start Vite dev server
npm run build    # regenerate data + build production bundle to dist/
npm run typecheck
```

Open the local URL Vite prints (usually `http://localhost:5173`).

</details>

## Deploying

The app is a static bundle — drop `dist/` anywhere. CI is set up for **Cloudflare Pages**:

- `.github/workflows/deploy.yml` builds on every push to `main` and deploys to the `navikota` Pages project via `wrangler-action`.
- Add two repository secrets: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

## Data

`data/places.json` is the single source of truth for the ~120 seeded places (incl. 21 CBT centres and all Allen campuses). Edit it, then run `npm run data` (or any `npm run dev`/`build`) to regenerate `src/data/places.ts`. Do not edit the generated file by hand.

Seed locations are approximate — the **Drag mode** button exists precisely for fixing pin spots, and your edits are saved to `localStorage` (`kota_map_pois_v3`), never to the repo.

## Credits

Design & interaction inspired by [iitk](https://github.com/ni5arga/iitk) — a campus map & search for IIT Kanpur.

## License

MIT — see [LICENSE](LICENSE).

---

made by **ashyy** with <3
