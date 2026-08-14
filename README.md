# 🌸 NaviKota

> your cute little map-guide to **Kota — the coaching city** 🗺️💜

NaviKota is a single-file web app that maps every place a Kota student actually needs — coachings, hostels & mess, restaurants, salons, shops, CBT test centres, and landmarks around **Rajiv Gandhi Nagar / Talwandi** — with live location tracking, fares, reviews, and photos.

---

## ✨ Features

- 🎯 **90+ places** pre-loaded — Allen campuses (SABAL, SAMARTH, SAFALYA, SANKALP…), Viable Solutions, Desh Ki Dharti, Ayushmann Inn, and more
- 📍 **Live tracking** — your lilac dot on the map, follows you as you move
- 🧭 **Navigate** — distance + ETA + estimated **auto / Rapido / Uber** fares, or open turn-by-turn in Google Maps
- 🏠 **Set as Home** — gold ★ pin; distance & fares measure from home when tracking is off
- ⭐ **Reviews** — rate & review places, see Google ratings, link out to Google Maps listings
- 🕐 **Open/closed + price range** — status, hours, and ₹ tags on every pin, with filters
- 🖼️ **Photos** — real images on every pin, or paste your own
- 🔍 **Search, categories, drag-to-fix** — edit, delete, and add places freely
- 💾 Everything saves to your browser (localStorage) + export/import as JSON

## 🛠️ Built with

- 🍃 **Leaflet** + OpenStreetMap — no API keys needed
- ✨ Vanilla JS, hand-rolled lilac aesthetic (Fraunces + Inter + IBM Plex Mono)

---

## 🚀 How to run this project

<details>
<summary><b>👀 Click me — choose how you want to run it</b></summary>

<br>

**Option 1 — Just open it (easiest)** 🎈

Double-click `index.html` and it opens in your browser.

> ⚠️ Live location may be blocked on `file://`. If tracking fails, use Option 2.

---

**Option 2 — Local server (recommended)** 🖥️

From this folder, run one of:

```bash
# Python
python -m http.server 8000
```

```bash
# Node
npx serve .
```

```bash
# VS Code
# install "Live Server" extension → right-click index.html → "Open with Live Server"
```

Then open `http://localhost:8000` — tracking and everything works here. 💜

</details>

---

## 📝 Notes

- Coordinates are **approximate** — enable **Drag mode** and pull pins to exact spots.
- Photos load from Wikimedia Commons; the map tiles come from OpenStreetMap, so an internet connection is needed.
- All your edits live in your browser's localStorage — hit **Export** regularly to keep a backup. 🗂️

---

<p align="center">
  made by <b>ashyy</b> with <3
</p>
