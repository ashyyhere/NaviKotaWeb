import type { Place } from "../types";
import { CATS, PRICE_LBL } from "../categories";
import { state } from "../lib/store";
import { distHint } from "../lib/geo";
import { originPos } from "../lib/store";

export function escapeHtml(s: unknown): string {
  return String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );
}

export function stars(r: number): string {
  const n = Math.max(0, Math.min(5, Math.round(r)));
  return "★".repeat(n) + "☆".repeat(5 - n);
}

export function reviewsHtml(p: Place): string {
  const reviews = p.reviews || [];
  let h = `<label style="margin-top:10px">Reviews</label>`;
  h += `<a class="g-link" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    p.name + " Kota"
  )}">See listing & reviews on Google ↗</a>`;
  if (reviews.length) {
    const avg = (reviews.reduce((a, r) => a + r.s, 0) / reviews.length).toFixed(1);
    h += `<div class="rev-list"><div style="color:var(--ink-dim);font-size:11.5px">Local avg ${avg} ${stars(+avg)}</div>`;
    reviews
      .slice(-6)
      .reverse()
      .forEach(r => {
        h += `<div class="rev"><span class="stars">${stars(r.s)}</span> <span class="rev-txt">${escapeHtml(
          r.t
        )}</span><span class="rev-meta">${escapeHtml(r.n)} · ${escapeHtml(r.d)}</span></div>`;
      });
    h += `</div>`;
  } else {
    h += `<div class="rev-empty">No local reviews yet.</div>`;
  }
  h += `<div class="rev-form">
    <div class="two">
      <input id="rv-name" placeholder="Your name">
      <select id="rv-stars"><option value="5">5 ★</option><option value="4">4 ★</option><option value="3">3 ★</option><option value="2">2 ★</option><option value="1">1 ★</option></select>
    </div>
    <input id="rv-text" placeholder="How was it?">
    <button data-act="review" data-id="${p.id}">Post review</button>
  </div>`;
  return h;
}

export function popupContent(p: Place): string {
  const opts = (Object.entries(CATS) as [string, { label: string; color: string; letter: string }][])
    .map(([k, v]) => `<option value="${k}" ${p.cat === k ? "selected" : ""}>${v.label}</option>`)
    .join("");
  const priceSel = PRICE_LBL.map((l, i) => `<option value="${i}" ${p.price === i ? "selected" : ""}>${l}</option>`).join("");
  const openSel = `<option value="open" ${p.open ? "selected" : ""}>Open</option><option value="closed" ${
    !p.open ? "selected" : ""
  }>Closed</option>`;
  const isHome = p.id === state.homeId;
  const catInfo = CATS[p.cat] || CATS.shop;
  const imgSrc = p.img || "";
  const origin = originPos();

  return `
    <h3>${escapeHtml(p.name)} ${isHome ? '<span class="stars">★</span>' : ""}</h3>
    <div class="ph">
      <div class="ph-ph" style="color:${catInfo.color}">${catInfo.letter}</div>
      ${imgSrc ? `<img src="${escapeHtml(imgSrc)}" loading="lazy" onerror="this.style.display='none'" alt="${escapeHtml(p.name)}">` : ""}
    </div>
    <div class="status-line">
      <span class="dot ${p.open ? "open" : "closed"}"></span>
      <span>${p.open ? "Open now" : "Closed"}</span>
      <span class="price-badge">· ${PRICE_LBL[p.price ?? 0] || "Free"}</span>
      ${p.hours ? `<span class="price-badge">· ${escapeHtml(p.hours)}</span>` : ""}
    </div>
    ${p.rating ? `<div class="google-rate">Google ${stars(p.rating)} ${p.rating.toFixed(1)} (${p.ratingCount ?? 0} reviews)</div>` : ""}
    <div class="dist-hint">${distHint(p, origin)}</div>
    <label>Name</label><input type="text" id="ed-name" value="${escapeHtml(p.name)}">
    <label>Category</label><select id="ed-cat">${opts}</select>
    <div class="two">
      <div><label>Hours</label><input type="text" id="ed-hours" value="${escapeHtml(p.hours ?? "")}" placeholder="e.g. 9:00 AM – 6:30 PM"></div>
      <div><label>Status</label><select id="ed-open">${openSel}</select></div>
    </div>
    <div class="two">
      <div><label>Price range</label><select id="ed-price">${priceSel}</select></div>
      <div><label>Notes</label></div>
    </div>
    <textarea id="ed-notes">${escapeHtml(p.notes ?? "")}</textarea>
    <label>Image URL (paste any photo link)</label><input type="text" id="ed-img" value="${escapeHtml(p.img ?? "")}" placeholder="https://…">
    ${reviewsHtml(p)}
    <div class="pop-btns">
      <button class="nav" data-act="nav" data-id="${p.id}">Navigate</button>
      <button class="homeb" data-act="home" data-id="${p.id}">${isHome ? "★ Home" : "Set as Home"}</button>
      <button data-act="save" data-id="${p.id}">Save</button>
      <button class="del" data-act="del" data-id="${p.id}">Delete</button>
    </div>
    <div class="moved-hint">${state.editMode ? "Drag the pin to reposition it." : "Tip: enable Drag mode to reposition."}</div>`;
}
