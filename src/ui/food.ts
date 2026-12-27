import { photoSources } from "./photos";
import type { Place, MenuItem } from "../types";
import { CATS } from "../categories";
import { escapeHtml as esc } from "./html";

function photos(p: Place) {
  return [...new Set([p.img || "", ...p.images || []].filter(url => /^https?:\/\//i.test(url)))];
}

export function thumbnail(p:Place):string {
  const url=photos(p)[0] || p.illustration;
  if(!url || !/^https?:\/\//i.test(url)) return "";
  return `<div class="food-thumb" style="background:${CATS[p.cat].color}">${CATS[p.cat].label}
    <img loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(url)}" onerror="this.remove()"></div>`;
}

export function gallery(p: Place): string {
  const urls = photos(p);
  if(p.illustration && /^https?:\/\//i.test(p.illustration) && !urls.includes(p.illustration)) urls.push(p.illustration);
  const cat = CATS[p.cat];
  const icons: Record<string,string> = {streetfood:"🥟", cafe:"☕", restaurant:"🍛", stay:"🍱"};
  const icon = icons[p.cat] || "📍";
  const placeholder = `<span class="placeholder" style="background:${cat.color}"><b>${icon}</b>${cat.label}</span>`;
  return `<div class="photos">${urls.length ? urls.map((url,i) =>
    `<button disabled aria-label="Enlarge photo ${i+1}">${placeholder}
      <img loading="lazy" src="${esc(url)}" alt="${esc(p.name)}" referrerpolicy="no-referrer">
      ${url.includes("wikimedia.org") && !(p.photoCredit && i===0) ? "<small>Illustration</small>" : ""}</button>`).join("") : placeholder}</div>
    <section class="photo-sources"><button title="Look up this pin with Wikipedia, Panoramax and Google Maps">More photos</button> <a target="_blank" rel="noopener noreferrer">Google Maps ↗</a><div aria-live="polite"></div></section>
    ${p.tags ? `<div class="tags">${[p.tags["name:hi"],p.tags.cuisine,p.tags["addr:street"],p.tags["addr:suburb"],
      p.tags.phone||p.tags["contact:phone"],...["diet:vegetarian","delivery","takeaway"].map(k=>p.tags?.[k]?k+" · "+p.tags[k]:"")]
      .filter(Boolean).map(t=>`<span>${esc(t)}</span>`).join("")}</div>` : ""}
    ${p.sourceUrl && /^https?:\/\//i.test(p.sourceUrl) ? `<a target="_blank" rel="noopener" href="${esc(p.sourceUrl)}">Listing ↗</a> ` : ""}
    ${p.photoCredit && /^https?:\/\//i.test(p.photoCredit) ? `<a target="_blank" rel="noopener" href="${esc(p.photoCredit)}">Photo credit ↗</a> ` : ""}
    ${p.communityTag ? `<span class="pick">${esc(p.communityTag)}</span>` : ""}`;
}

export function menu(p: Place): string {
  if (!p.menu?.length) return "";
  return `<section class="menu">
    <div class="menu-label">${esc(p.menuStatus || "Local menu")}</div>
    <div class="menu-tabs"><button aria-pressed="true">Menu</button><button aria-pressed="false">★ Must-Try Items</button></div>
    ${p.menu.map(g => `<section><h3>${esc(g.category)}</h3>${g.items.map(i =>
      `<div class="dish" data-star="${!!i.isFamous}">
        <span aria-label="${i.isVeg == null ? "Diet unknown" : i.isVeg ? "Veg" : "Non-veg"}" class="diet" data-veg="${i.isVeg}">●</span>
        <span>${i.isFamous ? "★ " : ""}${esc(i.name)}</span>
        <b>${i.price ? esc(/^\d/.test(i.price) ? "₹"+i.price : i.price) : "—"}</b>
      </div>`).join("")}</section>`).join("")}
    <p hidden>No must-try items yet.</p>
    <small>Green · veg / Red · non-veg / Grey · unknown<br>~₹ indicates an estimate. Confirm prices and ingredients.</small>
  </section>`;
}

function itemRow(category = "", i: MenuItem = {name:""}) {
  return `<fieldset class="menu-edit">
    <label>Category<input name="group" value="${esc(category)}" placeholder="Snacks"></label>
    <label>Item<input name="dish" value="${esc(i.name)}"></label>
    <div class="p-two"><label>Price<input name="amount" value="${esc(i.price || "")}" placeholder="₹60"></label>
    <label>Diet<select name="diet"><option value="">Unknown</option>
    <option value="veg" ${i.isVeg===true?"selected":""}>Veg</option>
    <option value="non" ${i.isVeg===false?"selected":""}>Non-veg</option></select></label></div>
    <div class="rates"><label><input type="checkbox" ${i.isFamous?"checked":""}> Must-try</label>
    <button type="button">Remove</button></div></fieldset>`;
}

export function foodEditor(p: Place) {
  return `<label class="f" for="ed-img">Photo URLs · one per line</label>
    <textarea id="ed-img" placeholder="https://…">${esc(photos(p).join("\n"))}</textarea>
    <details id="menu-editor"><summary>Add / Edit Menu &amp; Price</summary>
    ${(p.menu || []).flatMap(g => g.items.map(i => itemRow(g.category,i))).join("")}
    <button id="new-item">+ Add item</button></details>`;
}

export function saveFood(p: Place, panel: HTMLElement) {
  const urls = panel.querySelector<HTMLTextAreaElement>("#ed-img")!.value.split(/\s+/).filter(s => /^https?:\/\//i.test(s));
  p.images = [...new Set(urls)];
  p.img = p.images[0] || "";
  const groups = new Map<string,MenuItem[]>();
  for (const row of panel.querySelectorAll(".menu-edit")) {
    const value = (key:string) => row.querySelector<HTMLInputElement>(`[name="${key}"]`)!.value.trim();
    const name = value("dish");
    if (!name) continue;
    const category = value("group") || "Menu";
    const items = groups.get(category) || [];
    items.push({name, price:value("amount") || undefined,
      isVeg:value("diet") ? value("diet")==="veg" : undefined,
      isFamous:row.querySelector<HTMLInputElement>("[type=checkbox]")!.checked});
    groups.set(category,items);
  }
  const updated=Array.from(groups, ([category,items]) => ({category,items}));
  const key=(groups:Place["menu"])=>JSON.stringify(groups?.map(g=>[g.category,g.items.map(i=>[i.name,i.price,!!i.isFamous,i.isVeg])]));
  if(key(updated)!==key(p.menu) && (updated.length || p.menu)) {
    p.menu=updated;
    p.menuStatus="Local edit";
  }
}

export function bindFood(panel: HTMLElement,p: Place) {
  photoSources(p,panel);
  for (const img of panel.querySelectorAll<HTMLImageElement>(".photos img")) {
    const button = img.closest("button")!;
    const finish = () => {
      if (img.naturalWidth) button.disabled = false;
      else { img.remove(); button.querySelector("small")?.remove(); }
    };
    img.onload = img.onerror = finish;
    if (img.complete) finish();
    button.onclick = () => {
      const dialog = document.createElement("dialog");
      dialog.className = "lightbox";
      dialog.innerHTML = '<button autofocus>Close ×</button><div></div>';
      const copy = img.cloneNode() as HTMLImageElement;
      copy.onclick = () => copy.classList.toggle("zoomed");
      dialog.querySelector("div")!.append(copy);
      dialog.querySelector("button")!.onclick = () => dialog.close();
      dialog.onclose = () => dialog.remove();
      document.body.append(dialog);
      dialog.showModal();
    };
  }
  const tabs = panel.querySelectorAll<HTMLButtonElement>(".menu-tabs button");
  tabs.forEach((tab,index) => tab.onclick = () => {
    tabs.forEach(b => b.setAttribute("aria-pressed",String(b===tab)));
    panel.querySelectorAll<HTMLElement>(".dish").forEach(el => el.hidden = !!index && el.dataset.star!=="true");
    panel.querySelectorAll<HTMLElement>(".menu section").forEach(g => g.hidden = !g.querySelector(".dish:not([hidden])"));
    panel.querySelector<HTMLElement>(".menu p")!.hidden = !!panel.querySelector(".dish:not([hidden])");
  });
  const editor = panel.querySelector<HTMLElement>("#menu-editor")!;
  editor.onclick = e => {
    const button = (e.target as HTMLElement).closest("button");
    if (button?.id === "new-item") {
      button.insertAdjacentHTML("beforebegin",itemRow());
      button.previousElementSibling?.querySelector("input")?.focus();
    } else button?.closest("fieldset")?.remove();
  };
}
