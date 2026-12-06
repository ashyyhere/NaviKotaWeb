# NaviKota

> A map-guide to Kota, the coaching city. Coachings, hostels, genuine food spots, CBT centres, libraries & more — with dish-level search, live tracking, and fares.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-navikota.pages.dev-a388ee?style=for-the-badge&logo=cloudflarepages&logoColor=white)](https://navikota.pages.dev)
[![GitHub Repo](https://img.shields.io/badge/GitHub-NaviKotaWeb-000000?style=for-the-badge&logo=github&logoColor=white)](https://github.com/ashyyhere/NaviKotaWeb)
[![Report Bug](https://img.shields.io/badge/Report-Bug-ff6b6b?style=for-the-badge&logo=github&logoColor=white)](https://github.com/ashyyhere/NaviKotaWeb/issues)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.0-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffdc58?style=for-the-badge)](LICENSE)

NaviKota is a fast, client-side map app built with [Leaflet](https://leafletjs.com) + TypeScript + [Vite](https://vitejs.dev), styled with a **Neobrutalism** theme. It starts with **147 seeded places** around Kota (21 CBT centres, Allen's campuses, hostels, libraries, and genuine Reddit/local-recommended food spots) and lets you search by dish, filter, edit, drag, and navigate between them — entirely client-side, no server.

---

## Features

- **11 categories** — Coaching, Restaurant, Cafe & Chai, Street Food, Salon, Shop, CBT Centre, Medical, Hostel & Mess, Library & Study, Area / Landmark — each with a coloured pin
- **⌘K command palette & dish search** — search by place name, category, notes, price, **or specific dishes** (e.g. search `burger`, `momos`, `kachori`, `ramen`, `dosa`, `dal baati`), plus quick commands with `↑↓`/`↵`/`tab` keyboard control
- **Neobrutalism UI** — bold `2px` borders, hard offset shadows, high-contrast light/dark modes, and dish tag pills on location cards
- **Filters** — price range (Free → ₹₹₹₹) and open/closed status
- **Live tracking** — shows your position + accuracy circle, auto-follows as you move
- **Navigate** — straight-line distance, walking/auto ETA, and approximate **Auto / Rapido / Uber fares**, with an *Open in Google Maps* link
- **Set as Home** — gold ★ pin used as the default origin when tracking is off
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
