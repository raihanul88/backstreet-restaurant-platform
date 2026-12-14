"use client";

import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import FormControlLabel from "@mui/material/FormControlLabel";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  Cancel01Icon, CheckmarkCircle02Icon, Invoice01Icon, Notification03Icon, PrinterIcon, Search01Icon, ShoppingBag01Icon,
} from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { DishImage, EmptyState, Money, QtyStepper, StatusChip, TotalsTable } from "@/components/ui";
import { printReceipt, SettleDialog, WebOrdersBar } from "@/features/staff/orders";
import { useStaff } from "@/features/staff/StaffProvider";
import { api, errorCode } from "@/lib/api";
import { beep, useServerEvents, useTick } from "@/lib/hooks";
import { minsSince, money, nm } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { Category, DiningTable, MenuItem as Dish, Order, PayMethod, PromoResult, ServiceRequest } from "@/lib/types";

export default function PosPage() {
  const { branch } = useStaff();
  const { t, te, lang } = useT();
  const toast = useToast();
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up("lg"));
  useTick();

  const { data: cats = [] } = useSWR<Category[]>("/categories");
  const { data: dishes = [], mutate: reloadDishes } = useSWR<Dish[]>("/menu-items");
  const { data: tables = [] } = useSWR<DiningTable[]>("/tables");
  const { data: orders = [], mutate: reloadOrders } = useSWR<Order[]>("/orders", { refreshInterval: 30000 });
  const { data: requests = [], mutate: reloadReq } = useSWR<ServiceRequest[]>("/service-requests");

  useServerEvents((type) => {
    if (type.startsWith("order")) reloadOrders();
    if (type === "order.created" || type === "request.created") beep();
    if (type.startsWith("request")) reloadReq();
    if (type === "menu.updated" || type === "order.created") reloadDishes();
  });

  // ----- current order -----
  const [tab, setTab] = useState<"new" | "bills">("new");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [type, setType] = useState<"dine_in" | "takeaway">("dine_in");
  const [tableId, setTableId] = useState("");
  const [guests, setGuests] = useState("");
  const [note, setNote] = useState("");
  const [promo, setPromo] = useState("");
  const [promoRes, setPromoRes] = useState<PromoResult | null>(null);
  const [payNow, setPayNow] = useState(false);
  const [method, setMethod] = useState<PayMethod>("cash");
  const [busy, setBusy] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");

  const lines = Object.entries(cart).map(([id, qty]) => ({ id, qty }));
  const count = lines.reduce((a, l) => a + l.qty, 0);
  const dish = (id: string) => dishes.find((d) => d.id === id);
  const sub = lines.reduce((a, l) => a + (dish(l.id)?.price ?? 0) * l.qty, 0);
  const disc = promoRes?.ok ? Math.min(promoRes.discount ?? 0, sub) : 0;
  const vat = Math.round(((sub - disc) * branch.vat_percent) / 100);
  const sc = Math.round(((sub - disc) * branch.service_charge_percent) / 100);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return dishes.filter((d) => (cat === "all" || d.category_id === cat) && (!needle || [d.name_en, d.name_bn, d.name_zh].some((s) => s.toLowerCase().includes(needle))));
  }, [dishes, cat, q]);

  const setQty = (id: string, qty: number) => setCart((c) => { const n = { ...c }; if (qty <= 0) delete n[id]; else n[id] = Math.min(qty, 99); return n; });
  const reset = () => { setCart({}); setNote(""); setPromo(""); setPromoRes(null); setGuests(""); setPayNow(false); setDrawer(false); };

  const checkPromo = async () => {
    try { setPromoRes(await api.post<PromoResult>("/promo/check", { code: promo, items: lines })); } catch (e) { toast(te(errorCode(e)), "error"); }
  };

  const send = async () => {
    setBusy(true);
    try {
      const o = await api.post<Order>("/orders", {
        type, table_id: type === "dine_in" ? tableId || null : null, guests: guests ? Number(guests) : null, note, lang,
        promo: promoRes?.ok ? promo : "", items: lines, paid: payNow, payment_method: payNow ? method : null,
      });
      toast(t("order_sent", { n: o.order_no }));
      reset();
      reloadOrders();
      if (payNow) printReceipt(o, branch, lang);
    } catch (e) {
      toast(te(errorCode(e)), "error");
    } finally {
      setBusy(false);
    }
  };

  // ----- open bills -----
  const open = orders.filter((o) => o.status !== "pending" && o.status !== "cancelled" && o.payment_status === "unpaid" && o.type !== "delivery");
  const [selected, setSelected] = useState<string[]>([]);
  const [settleOpen, setSettleOpen] = useState(false);
  const selOrders = open.filter((o) => selected.includes(o.id));
  const groupMap = new Map<string, Order[]>();
  for (const o of open) {
    const k = o.table_number ? `T${o.table_number}` : `#${o.order_no}`;
    groupMap.set(k, [...(groupMap.get(k) ?? []), o]);
  }
  const groups = [...groupMap.entries()];

  const orderAct = async (o: Order, status: "served" | "cancelled") => {
    try { await api.patch(`/orders/${o.id}/status`, { status }); reloadOrders(); } catch (e) { toast(te(errorCode(e)), "error"); }
  };
  const doneReq = async (r: ServiceRequest) => { await api.post(`/service-requests/${r.id}/done`); reloadReq(); };

  const orderPanel = (
    <Stack spacing={1.5} sx={{ p: 2, height: "100%" }}>
      <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={type} onChange={(_, v) => v && setType(v)}>
        <ToggleButton value="dine_in">{t("dine_in")}</ToggleButton>
        <ToggleButton value="takeaway">{t("takeaway")}</ToggleButton>
      </ToggleButtonGroup>
      {type === "dine_in" && (
        <Stack direction="row" spacing={1}>
          <TextField select label={t("table")} value={tableId} onChange={(e) => setTableId(e.target.value)}>
            <MenuItem value="">{t("no_table")}</MenuItem>
            {tables.map((tb) => <MenuItem key={tb.id} value={tb.id}>{t("table_n", { n: tb.number })}</MenuItem>)}
          </TextField>
          <TextField label={t("guests")} type="number" value={guests} onChange={(e) => setGuests(e.target.value)} sx={{ maxWidth: 100 }} />
        </Stack>
      )}
      <Box sx={{ flex: 1, overflowY: "auto", minHeight: 120 }}>
        {lines.length === 0 ? (
          <EmptyState icon={ShoppingBag01Icon} title={t("cart_empty")} />
        ) : (
          <Stack divider={<Divider flexItem />} spacing={1}>
            {lines.map((l) => {
              const d = dish(l.id);
              if (!d) return null;
              return (
                <Stack key={l.id} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700 }} noWrap>{nm(d, lang)}</Typography>
                    <Typography variant="caption" color="text.secondary">{money(d.price)}</Typography>
                  </Box>
                  <QtyStepper qty={l.qty} onChange={(n) => setQty(l.id, n)} size="small" max={99} />
                  <Money value={d.price * l.qty} sx={{ minWidth: 56, textAlign: "right" }} />
                </Stack>
              );
            })}
          </Stack>
        )}
      </Box>
      <TextField label={t("note")} value={note} onChange={(e) => setNote(e.target.value)} />
      <Stack direction="row" spacing={1}>
        <TextField label={t("promo")} value={promo} onChange={(e) => { setPromo(e.target.value.toUpperCase()); setPromoRes(null); }}
          error={!!promoRes && !promoRes.ok} helperText={promoRes && !promoRes.ok ? te(promoRes.reason ?? "promo_invalid", { v: money(promoRes.min_order) }) : undefined} />
        <Button variant="outlined" onClick={checkPromo} disabled={!promo || !lines.length}>{t("apply")}</Button>
      </Stack>
      <TotalsTable rows={[
        [t("subtotal"), sub],
        ...(disc ? [[t("discount"), -disc] as [string, number]] : []),
        ...(vat ? [[t("vat"), vat] as [string, number]] : []),
        ...(sc ? [[t("service_charge"), sc] as [string, number]] : []),
        [t("total"), sub - disc + vat + sc, true],
      ]} />
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
        <FormControlLabel control={<Switch checked={payNow} onChange={(e) => setPayNow(e.target.checked)} />} label={t("pay_now")} />
        {payNow && (
          <TextField select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)} sx={{ maxWidth: 130 }}>
            {(["cash", "bkash", "nagad", "card"] as PayMethod[]).map((m) => <MenuItem key={m} value={m}>{t(m)}</MenuItem>)}
          </TextField>
        )}
      </Stack>
      <Button variant="contained" size="large" disabled={busy || !lines.length} onClick={send}>{t("send_order")}</Button>
    </Stack>
  );

  return (
    <Box sx={{ display: "flex", flex: 1, minHeight: 0 }}>
      <Box sx={{ flex: 1, p: { xs: 1.5, md: 2.5 }, minWidth: 0 }}>
        <WebOrdersBar orders={orders} onChange={reloadOrders} />
        {requests.length > 0 && (
          <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap" }} useFlexGap>
            {requests.map((r) => (
              <Chip key={r.id} color={r.kind === "bill" ? "secondary" : "primary"} onDelete={() => doneReq(r)} deleteIcon={<Icon icon={CheckmarkCircle02Icon} size={18} />}
                icon={<Icon icon={r.kind === "bill" ? Invoice01Icon : Notification03Icon} size={16} />}
                label={`${t("table_n", { n: r.table_number })} · ${t(r.kind === "bill" ? "ask_bill" : "call_waiter")} · ${minsSince(r.created_at)}′`} />
            ))}
          </Stack>
        )}
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab value="new" label={t("current_order")} />
          <Tab value="bills" label={<Badge color="primary" badgeContent={open.length} sx={{ pr: 1.5 }}>{t("open_bills")}</Badge>} />
        </Tabs>

        {tab === "new" ? (
          <>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }}>
              <TextField placeholder={t("search")} value={q} onChange={(e) => setQ(e.target.value)} sx={{ maxWidth: { sm: 260 } }}
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><Icon icon={Search01Icon} size={18} /></InputAdornment> } }} />
              <Stack direction="row" spacing={1} sx={{ overflowX: "auto", scrollbarWidth: "none" }}>
                <Chip label={t("all")} color={cat === "all" ? "primary" : "default"} onClick={() => setCat("all")} />
                {cats.map((c) => <Chip key={c.id} label={nm(c, lang)} color={cat === c.id ? "primary" : "default"} onClick={() => setCat(c.id)} />)}
              </Stack>
            </Stack>
            <Grid container spacing={1.5}>
              {shown.map((d) => {
                const low = d.stock_qty != null && d.stock_qty <= d.low_stock_at;
                return (
                  <Grid key={d.id} size={{ xs: 6, sm: 4, md: 3, xl: 2 }}>
                    <Card sx={{ opacity: d.is_available ? 1 : 0.45, position: "relative", borderColor: cart[d.id] ? "primary.main" : undefined, borderWidth: cart[d.id] ? 2 : 1 }}>
                      <CardActionArea disabled={!d.is_available} onClick={() => setQty(d.id, (cart[d.id] ?? 0) + 1)} sx={{ p: 1 }}>
                        <DishImage src={d.image_url} alt="" height={84} rounded={12} />
                        <Typography sx={{ fontWeight: 700, mt: 1, lineHeight: 1.2, fontSize: 14 }}>{nm(d, lang)}</Typography>
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mt: 0.5 }}>
                          <Money value={d.price} color="primary" variant="body2" />
                          {d.stock_qty != null && <Chip size="small" color={low ? "warning" : "default"} label={d.stock_qty} sx={{ height: 20 }} />}
                        </Stack>
                      </CardActionArea>
                      {cart[d.id] > 0 && (
                        <Chip label={cart[d.id]} color="primary" size="small" sx={{ position: "absolute", top: 6, right: 6, fontWeight: 800 }} />
                      )}
                    </Card>
                  </Grid>
                );
              })}
            </Grid>
          </>
        ) : (
          <>
            {selOrders.length > 0 && (
              <Paper sx={{ p: 1.5, mb: 2, display: "flex", gap: 1, alignItems: "center", borderRadius: 3, position: "sticky", top: { xs: 60, lg: 8 }, zIndex: 3 }} elevation={3}>
                <Typography sx={{ fontWeight: 800, flex: 1 }}>{selOrders.length} · {money(selOrders.reduce((a, o) => a + o.total, 0))}</Typography>
                <BillPromo orders={selOrders} onDone={reloadOrders} />
                <Button variant="contained" onClick={() => setSettleOpen(true)}>{t("settle")}</Button>
              </Paper>
            )}
            {groups.length === 0 && <EmptyState icon={Invoice01Icon} title={t("no_orders")} />}
            <Grid container spacing={2}>
              {groups.map(([key, list]) => (
                <Grid key={key} size={{ xs: 12, md: 6, xl: 4 }}>
                  <Card>
                    <Stack direction="row" sx={{ p: 1.5, alignItems: "center", bgcolor: "action.hover" }}>
                      <Typography variant="h6" sx={{ flex: 1 }}>{key.startsWith("T") ? t("table_n", { n: key.slice(1) }) : t("takeaway")}</Typography>
                      <Button size="small" onClick={() => setSelected(list.map((o) => o.id))}>{t("all")}</Button>
                    </Stack>
                    {list.map((o) => (
                      <Box key={o.id} sx={{ p: 1.5, borderTop: 1, borderColor: "divider", bgcolor: selected.includes(o.id) ? "action.selected" : undefined, cursor: "pointer" }}
                        onClick={() => setSelected((s) => (s.includes(o.id) ? s.filter((x) => x !== o.id) : [...s, o.id]))}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
                          <Typography sx={{ fontWeight: 800 }}>#{o.order_no}</Typography>
                          <StatusChip status={o.status} />
                          <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>{minsSince(o.created_at)}′ · {o.source.toUpperCase()}</Typography>
                          <Money value={o.total} />
                        </Stack>
                        <Typography variant="body2" color="text.secondary">{o.items.filter((i) => i.status !== "cancelled").map((i) => `${i.qty}× ${nm(i, lang)}`).join(", ")}</Typography>
                        <Stack direction="row" spacing={0.5} sx={{ mt: 1 }} onClick={(e) => e.stopPropagation()}>
                          {o.status === "ready" && <Button size="small" variant="outlined" onClick={() => orderAct(o, "served")}>{t("served")}</Button>}
                          <IconButton size="small" aria-label={t("print")} onClick={() => printReceipt(o, branch, lang)}><Icon icon={PrinterIcon} size={18} /></IconButton>
                          <IconButton size="small" aria-label={t("cancel")} color="error" onClick={() => confirm(`${t("cancel")} #${o.order_no}?`) && orderAct(o, "cancelled")}>
                            <Icon icon={Cancel01Icon} size={18} />
                          </IconButton>
                        </Stack>
                      </Box>
                    ))}
                    <Box sx={{ p: 1.5, borderTop: 1, borderColor: "divider" }}>
                      <TotalsTable rows={[[t("total"), list.reduce((a, o) => a + o.total, 0), true]]} />
                    </Box>
                  </Card>
                </Grid>
              ))}
            </Grid>
            <SettleDialog orders={selOrders} open={settleOpen} onClose={() => setSettleOpen(false)} onDone={() => { selOrders.forEach((o) => printReceipt({ ...o, payment_status: "paid" }, branch, lang)); setSelected([]); reloadOrders(); }} />
          </>
        )}
      </Box>

      {wide ? (
        <Paper square sx={{ width: 380, borderLeft: 1, borderColor: "divider", position: "sticky", top: 0, height: "100dvh", display: "flex", flexDirection: "column" }}>
          <Typography variant="h6" sx={{ px: 2, pt: 2 }}>{t("current_order")}</Typography>
          {orderPanel}
        </Paper>
      ) : (
        <>
          {count > 0 && tab === "new" && (
            <Button variant="contained" size="large" onClick={() => setDrawer(true)}
              sx={{ position: "fixed", left: 12, right: 12, bottom: 16, zIndex: 1100, justifyContent: "space-between", py: 1.5, boxShadow: 8 }}>
              <span>{count} · {t("current_order")}</span><span>{money(sub - disc + vat + sc)}</span>
            </Button>
          )}
          <Drawer anchor="bottom" open={drawer} onClose={() => setDrawer(false)} slotProps={{ paper: { sx: { height: "92dvh", borderTopLeftRadius: 24, borderTopRightRadius: 24 } } }}>
            {orderPanel}
          </Drawer>
        </>
      )}
    </Box>
  );
}

function BillPromo({ orders, onDone }: { orders: Order[]; onDone: () => void }) {
  const { t, te } = useT();
  const toast = useToast();
  const [code, setCode] = useState("");
  const apply = async (c: string) => {
    try {
      const r = await api.post<PromoResult>("/orders/promo", { order_ids: orders.map((o) => o.id), code: c });
      if (!r.ok) toast(te(r.reason ?? "promo_invalid", { v: money(r.min_order) }), "error");
      onDone();
    } catch (e) {
      toast(te(errorCode(e)), "error");
    }
  };
  const has = orders.some((o) => o.promo_code);
  return has ? (
    <Button size="small" color="inherit" onClick={() => apply("")}>{t("remove")} {orders.find((o) => o.promo_code)?.promo_code}</Button>
  ) : (
    <Stack direction="row" spacing={0.5}>
      <TextField placeholder={t("promo")} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} sx={{ width: 120 }} />
      <Button size="small" onClick={() => apply(code)} disabled={!code}>{t("apply")}</Button>
    </Stack>
  );
}

