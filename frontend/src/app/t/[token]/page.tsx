"use client";

import Alert from "@mui/material/Alert";
import AppBar from "@mui/material/AppBar";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import Grid from "@mui/material/Grid";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { Invoice01Icon, Notification03Icon, ShoppingBag01Icon, Wifi01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { ColorModeToggle, EmptyState, LanguageMenu, Money, QtyStepper, TotalsTable } from "@/components/ui";
import { DishDialog, DishRow, type CartControls } from "@/features/customer/DishCard";
import OrderTracker from "@/features/customer/OrderTracker";
import { api, errorCode } from "@/lib/api";
import { useStored } from "@/lib/hooks";
import { money, nm } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { PromoResult, PublicItem, PublicMenu } from "@/lib/types";

export default function TableMenuPage() {
  const { token } = useParams<{ token: string }>();
  const { t, te, lang } = useT();
  const toast = useToast();
  const { data: menu, error } = useSWR<PublicMenu>(`/qr/${token}/menu`, { refreshInterval: 60_000 });
  const [cart, setCart] = useStored<Record<string, number>>(`bs-qr-cart-${token}`, {});
  const [orders, setOrders] = useStored<string[]>(`bs-qr-orders-${token}`, []);
  const [cat, setCat] = useState("all");
  const [open, setOpen] = useState<PublicItem | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [note, setNote] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [promo, setPromo] = useState<PromoResult | null>(null);
  const [busy, setBusy] = useState(false);

  const item = (id: string) => menu?.items.find((i) => i.id === id);
  const lines = useMemo(() => Object.entries(cart).map(([id, qty]) => ({ id, qty })), [cart]);
  const count = lines.reduce((a, l) => a + l.qty, 0);
  const canOrder = menu?.branch.is_open !== false;
  const cc = (i: PublicItem): CartControls => ({
    qty: cart[i.id] ?? 0, canOrder,
    setQty: (q) => setCart((c) => { const n = { ...c }; if (q <= 0) delete n[i.id]; else n[i.id] = Math.min(q, 20); return n; }),
  });

  useEffect(() => {
    if (!promoCode || !lines.length) return;
    api.post<PromoResult>(`/qr/${token}/promo/check`, { code: promoCode, items: lines }).then(setPromo, () => setPromo(null));
  }, [promoCode, lines, token]);

  if (error) return <EmptyState title={te(errorCode(error))} />;
  if (!menu) return <Box sx={{ p: 2 }}><Skeleton variant="rounded" height={160} /><Skeleton variant="rounded" height={400} sx={{ mt: 2 }} /></Box>;

  const sub = lines.reduce((a, l) => a + (item(l.id)?.price ?? 0) * l.qty, 0);
  const disc = promo?.ok ? Math.min(promo.discount ?? 0, sub) : 0;
  const vat = Math.round(((sub - disc) * menu.branch.vat_percent) / 100);
  const sc = Math.round(((sub - disc) * menu.branch.service_charge_percent) / 100);
  const total = sub - disc + vat + sc;
  const items = cat === "all" ? menu.items : menu.items.filter((i) => i.category_id === cat);

  const request = async (kind: "waiter" | "bill") => {
    try {
      await api.post(`/qr/${token}/requests`, { kind });
      toast(t("request_sent"));
    } catch (e) {
      toast(te(errorCode(e)), "error");
    }
  };
  const place = async () => {
    setBusy(true);
    try {
      const r = await api.post<{ public_id: string }>(`/qr/${token}/orders`, { items: lines, note, lang, promo: promo?.ok ? promoCode : "" });
      setOrders((o) => [r.public_id, ...o].slice(0, 10));
      setCart({});
      setNote("");
      setPromoCode("");
      setPromo(null);
      setDrawer(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast(te(errorCode(e)), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100dvh", pb: 12 }}>
      <AppBar position="sticky" sx={{ bgcolor: "background.default", borderBottom: 1, borderColor: "divider" }}>
        <Toolbar sx={{ gap: 1 }}>
          <Image src="/img/icon-192.png" alt="" width={42} height={42} style={{ borderRadius: 10 }} />
          <Box sx={{ flex: 1 }}>
            <Typography sx={{ fontWeight: 800, lineHeight: 1.1 }}>{menu.branch.name}</Typography>
            <Typography variant="caption" color="primary" sx={{ fontWeight: 800 }}>{t("table_n", { n: menu.table?.number ?? "" })}</Typography>
          </Box>
          <LanguageMenu compact />
          <ColorModeToggle />
        </Toolbar>
      </AppBar>

      <Box sx={{ maxWidth: 760, mx: "auto", px: 2, pt: 2 }}>
        {!canOrder && <Alert severity="warning" sx={{ mb: 2, borderRadius: 3 }}>{menu.branch.closed_message || t("closed_now")}</Alert>}

        <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
          <Button fullWidth variant="outlined" startIcon={<Icon icon={Notification03Icon} size={18} />} onClick={() => request("waiter")}>{t("call_waiter")}</Button>
          <Button fullWidth variant="outlined" startIcon={<Icon icon={Invoice01Icon} size={18} />} onClick={() => request("bill")}>{t("ask_bill")}</Button>
        </Stack>

        {menu.branch.wifi_name && (
          <Alert icon={<Icon icon={Wifi01Icon} />} severity="info" sx={{ mb: 2, borderRadius: 3 }}>
            {t("wifi")}: <b>{menu.branch.wifi_name}</b>{menu.branch.wifi_password ? <> · <b>{menu.branch.wifi_password}</b></> : null}
          </Alert>
        )}

        {orders.length > 0 && (
          <Stack spacing={1.5} sx={{ mb: 3 }}>
            {orders.slice(0, 3).map((id) => <OrderTracker key={id} publicId={id} />)}
          </Stack>
        )}

        <Stack direction="row" spacing={1} sx={{ overflowX: "auto", mb: 2, scrollbarWidth: "none" }}>
          <Chip label={t("all")} color={cat === "all" ? "primary" : "default"} onClick={() => setCat("all")} />
          {menu.categories.map((c) => <Chip key={c.id} label={nm(c, lang)} color={cat === c.id ? "primary" : "default"} onClick={() => setCat(c.id)} />)}
        </Stack>
        <Grid container spacing={1.5}>
          {items.map((i) => <Grid key={i.id} size={12}><DishRow item={i} cc={cc(i)} onOpen={() => setOpen(i)} /></Grid>)}
        </Grid>
      </Box>

      {count > 0 && (
        <Box sx={{ position: "fixed", left: 12, right: 12, bottom: 12, zIndex: 1200, maxWidth: 736, mx: "auto" }}>
          <Button fullWidth size="large" variant="contained" onClick={() => setDrawer(true)} sx={{ justifyContent: "space-between", py: 1.75, boxShadow: 8 }}
            startIcon={<Badge badgeContent={count} color="secondary"><Icon icon={ShoppingBag01Icon} /></Badge>}>
            <span>{t("your_cart")}</span><span>{money(total)}</span>
          </Button>
        </Box>
      )}

      <Drawer anchor="bottom" open={drawer} onClose={() => setDrawer(false)} slotProps={{ paper: { sx: { borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "88dvh" } } }}>
        <Box sx={{ p: 2.5, maxWidth: 760, mx: "auto", width: "100%" }}>
          <Typography variant="h6" sx={{ mb: 1.5 }}>{t("your_cart")} · {t("table_n", { n: menu.table?.number ?? "" })}</Typography>
          <Stack spacing={1.25} divider={<Divider flexItem />}>
            {lines.map((l) => {
              const it = item(l.id);
              if (!it) return null;
              return (
                <Stack key={l.id} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <Typography sx={{ flex: 1, fontWeight: 700 }}>{nm(it, lang)}</Typography>
                  <QtyStepper qty={l.qty} onChange={cc(it).setQty} size="small" />
                  <Money value={it.price * l.qty} sx={{ minWidth: 60, textAlign: "right" }} />
                </Stack>
              );
            })}
          </Stack>
          <TextField label={`${t("note")} (${t("optional")})`} value={note} onChange={(e) => setNote(e.target.value)} sx={{ mt: 2 }} />
          <TextField label={t("promo")} value={promoCode} onChange={(e) => { setPromoCode(e.target.value.toUpperCase()); setPromo(null); }} sx={{ mt: 1.5 }}
            helperText={promoCode && promo && !promo.ok ? te(promo.reason ?? "promo_invalid", { v: money(promo.min_order) }) : undefined}
            error={!!(promoCode && promo && !promo.ok)} />
          <Box sx={{ my: 2 }}>
            <TotalsTable rows={[
              [t("subtotal"), sub],
              ...(disc ? [[t("discount"), -disc] as [string, number]] : []),
              ...(vat ? [[t("vat"), vat] as [string, number]] : []),
              ...(sc ? [[t("service_charge"), sc] as [string, number]] : []),
              [t("total"), total, true],
            ]} />
          </Box>
          <Button fullWidth size="large" variant="contained" disabled={busy || !canOrder} onClick={place}>{t("send_to_kitchen")}</Button>
        </Box>
      </Drawer>

      <DishDialog item={open} cc={open ? cc(open) : null} onClose={() => setOpen(null)} />
    </Box>
  );
}
