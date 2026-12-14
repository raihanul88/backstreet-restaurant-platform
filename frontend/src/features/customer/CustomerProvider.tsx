"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import useSWR from "swr";
import { api } from "@/lib/api";
import { useStored } from "@/lib/hooks";
import type { CartLine, PromoResult, PublicItem, PublicMenu, WebCustomer } from "@/lib/types";

type Mode = "pickup" | "delivery";

type Ctx = {
  menu: PublicMenu | undefined;
  menuError: unknown;
  reloadMenu: () => void;
  item: (id: string) => PublicItem | undefined;
  me: WebCustomer | null | undefined;
  reloadMe: () => Promise<unknown>;
  cart: Record<string, number>;
  setQty: (id: string, qty: number) => void;
  clearCart: () => void;
  lines: CartLine[];
  count: number;
  promo: PromoResult | null;
  promoCode: string;
  setPromoCode: (c: string) => void;
  mode: Mode;
  setMode: (m: Mode) => void;
  place: string;
  setPlace: (p: string) => void;
  totals: { sub: number; disc: number; vat: number; total: number };
  recentOrders: { id: string; at: number }[];
  rememberOrder: (publicId: string) => void;
};

const CustomerContext = createContext<Ctx | null>(null);

export function CustomerProvider({ children }: { children: React.ReactNode }) {
  const { data: menu, error: menuError, mutate } = useSWR<PublicMenu>("/public/menu", { refreshInterval: 60_000 });
  const { data: me, mutate: mutateMe } = useSWR<WebCustomer | null>("/public/me");
  const [cart, setCart] = useStored<Record<string, number>>("bs-cart", {});
  const [promoCode, setPromoCode] = useStored<string>("bs-promo", "");
  const [mode, setMode] = useStored<Mode>("bs-mode", "pickup");
  const [place, setPlace] = useStored<string>("bs-place", "");
  const [recentOrders, setRecent] = useStored<{ id: string; at: number }[]>("bs-orders", []);
  const [promo, setPromo] = useStored<PromoResult | null>("bs-promo-result", null);

  const item = useCallback((id: string) => menu?.items.find((i) => i.id === id), [menu]);

  // Drop dishes that disappeared or sold out since they were added.
  useEffect(() => {
    if (!menu) return;
    const stale = Object.keys(cart).filter((id) => !menu.items.find((i) => i.id === id && i.available));
    if (stale.length) {
      setCart((c) => {
        const n = { ...c };
        stale.forEach((id) => delete n[id]);
        return n;
      });
    }
  }, [menu, cart, setCart]);

  const lines = useMemo<CartLine[]>(() => Object.entries(cart).map(([id, qty]) => ({ id, qty })), [cart]);

  // Re-validate the coupon whenever the cart changes (server is the source of truth).
  const seq = useRef(0);
  useEffect(() => {
    if (!promoCode || lines.length === 0) {
      setPromo(null);
      return;
    }
    const n = ++seq.current;
    api.post<PromoResult>("/public/promo/check", { code: promoCode, items: lines }).then(
      (r) => n === seq.current && setPromo(r),
      () => n === seq.current && setPromo(null),
    );
  }, [promoCode, lines, setPromo]);

  const setQty = useCallback(
    (id: string, qty: number) =>
      setCart((c) => {
        const n = { ...c };
        if (qty <= 0) delete n[id];
        else n[id] = Math.min(qty, 20);
        return n;
      }),
    [setCart],
  );

  const totals = useMemo(() => {
    let sub = 0;
    for (const [id, q] of Object.entries(cart)) sub += (item(id)?.price ?? 0) * q;
    const disc = promo?.ok ? Math.min(promo.discount ?? 0, sub) : 0;
    const vatP = menu?.branch.vat_percent ?? 0;
    const scP = menu?.branch.service_charge_percent ?? 0;
    const vat = Math.round(((sub - disc) * vatP) / 100);
    const sc = Math.round(((sub - disc) * scP) / 100);
    return { sub, disc, vat: vat + sc, total: sub - disc + vat + sc };
  }, [cart, item, promo, menu]);

  const value: Ctx = {
    menu, menuError, reloadMenu: () => mutate(), item,
    me, reloadMe: () => mutateMe(),
    cart, setQty, clearCart: () => { setCart({}); setPromoCode(""); }, lines,
    count: Object.values(cart).reduce((a, b) => a + b, 0),
    promo, promoCode, setPromoCode,
    mode, setMode, place, setPlace, totals,
    recentOrders,
    rememberOrder: (id) => setRecent((r) => [{ id, at: Date.now() }, ...r.filter((o) => Date.now() - o.at < 30 * 86400e3)].slice(0, 20)),
  };
  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}

export function useCustomer() {
  const ctx = useContext(CustomerContext);
  if (!ctx) throw new Error("useCustomer must be used inside <CustomerProvider>");
  return ctx;
}
