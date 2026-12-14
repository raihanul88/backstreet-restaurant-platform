import type { Lang, Named, OpeningHours } from "./types";

export const TZ = "Asia/Dhaka";

export const money = (n: number | null | undefined) =>
  "৳" + Number(n ?? 0).toLocaleString("en-US", { maximumFractionDigits: 0 });

export const timeOf = (ts: string) =>
  new Date(ts).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });

export const dateTimeOf = (ts: string) =>
  new Date(ts).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ });

export const minsSince = (ts: string) => Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 60000));

/** Localised name with English fallback. */
export const nm = (x: Named | null | undefined, lang: Lang) =>
  !x ? "" : (lang === "bn" ? x.name_bn : lang === "zh" ? x.name_zh : x.name_en) || x.name_en;

type WithDesc = { description_en: string | null; description_bn: string | null; description_zh: string | null };
export const desc = (x: WithDesc, lang: Lang) =>
  (lang === "bn" ? x.description_bn : lang === "zh" ? x.description_zh : x.description_en) || x.description_en || "";

/** Discount % when an old (crossed-out) price is set. */
export const pctOff = (price: number, old: number | null) => (old && old > price ? Math.round((1 - price / old) * 100) : 0);

export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export function dhakaNow() {
  return new Date(new Date().toLocaleString("en-US", { timeZone: TZ }));
}

export function todayKey(): (typeof DAYS)[number] {
  return (["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const)[dhakaNow().getDay()];
}

/** Milliseconds until the store next opens, or null if no opening is scheduled this week. */
export function msToOpen(hours: OpeningHours): number | null {
  const now = dhakaNow();
  for (let add = 0; add < 8; add++) {
    const d = new Date(now);
    d.setDate(now.getDate() + add);
    const key = (["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const)[d.getDay()];
    const h = hours[key];
    if (!h || h.closed || !h.open) continue;
    const [hh, mm] = h.open.split(":").map(Number);
    d.setHours(hh, mm, 0, 0);
    if (d > now) return d.getTime() - now.getTime();
  }
  return null;
}

export const normPhone = (p: string) => {
  let d = String(p || "").replace(/\D/g, "");
  if (d.startsWith("880")) d = d.slice(2);
  if (/^1[3-9]\d{8}$/.test(d)) d = "0" + d;
  return /^01[3-9]\d{8}$/.test(d) ? d : null;
};

export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
