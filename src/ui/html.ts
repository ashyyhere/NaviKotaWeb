import type { Place } from "../types";
export function escapeHtml(s: unknown): string {
  return String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );
}

export function stars(r: number): string {
  const n = Math.max(0, Math.min(5, Math.round(r)));
  return "★".repeat(n) + "☆".repeat(5 - n);
}

export function famous(p: Place): string {
  const dishes = p.famousDishes?.length ? p.famousDishes : p.dishes?.slice(0, 1);
  if (!dishes?.length) return "";
  return `<span class="famous">★ FAMOUS FOR: ${escapeHtml(dishes.join(" · "))}${p.dishSuggested ? " (suggestion · unverified)" : ""}</span>`;
}
