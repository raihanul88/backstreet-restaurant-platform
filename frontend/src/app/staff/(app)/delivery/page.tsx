"use client";

import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import useSWR from "swr";
import { Add01Icon, Call02Icon, Delete02Icon, DeliveryTruck01Icon, PrinterIcon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { EmptyState, Money, StatusChip, TotalsTable } from "@/components/ui";
import { orderTotals, printReceipt, SettleDialog, WebOrdersBar } from "@/features/staff/orders";
import { useStaff } from "@/features/staff/StaffProvider";
import { api, errorCode } from "@/lib/api";
import { beep, useServerEvents, useTick } from "@/lib/hooks";
import { minsSince, money, nm, timeOf } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { MenuItem as Dish, Order, PayMethod, Rider } from "@/lib/types";

const ACTIVE = ["pending", "new", "preparing", "ready", "out_for_delivery"];

export default function DeliveryPage() {
  const { branch } = useStaff();
  const { t, te, lang } = useT();
  const toast = useToast();
  useTick();
  const { data: orders = [], mutate } = useSWR<Order[]>("/orders?type=delivery,takeaway", { refreshInterval: 30000 });
  const { data: riders = [] } = useSWR<Rider[]>("/riders?active=1");
  const [tab, setTab] = useState<"active" | "done">("active");
  const [sel, setSel] = useState<Order | null>(null);
  const [settle, setSettle] = useState<Order | null>(null);
  const [create, setCreate] = useState(false);

  useServerEvents((type) => {
    if (type.startsWith("order")) mutate();
    if (type === "order.created") beep();
  });

  const list = orders.filter((o) => (o.source === "web" || o.type === "delivery") && (tab === "active" ? ACTIVE.includes(o.status) : !ACTIVE.includes(o.status)));
  const current = sel ? orders.find((o) => o.id === sel.id) ?? null : null;

  const act = async (fn: () => Promise<unknown>) => { try { await fn(); mutate(); } catch (e) { toast(te(errorCode(e)), "error"); } };
  const status = (o: Order, s: string) => act(() => api.patch(`/orders/${o.id}/status`, { status: s }));
  const rider = (o: Order, id: string) => act(() => api.patch(`/orders/${o.id}/rider`, { rider_id: id || null }));

  return (
    <Box sx={{ p: { xs: 1.5, md: 2.5 } }}>
      <WebOrdersBar orders={orders} onChange={mutate} />
      <Stack direction="row" sx={{ alignItems: "center", mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ flex: 1 }}>
          <Tab value="active" label={t("delivery")} />
          <Tab value="done" label={t("st_paid")} />
        </Tabs>
        <Button variant="contained" startIcon={<Icon icon={Add01Icon} size={18} />} onClick={() => setCreate(true)}>{t("new_delivery")}</Button>
      </Stack>
      {list.length === 0 && <EmptyState icon={DeliveryTruck01Icon} title={t("no_orders")} />}
      <Grid container spacing={2}>
        {list.map((o) => (
          <Grid key={o.id} size={{ xs: 12, md: 6, xl: 4 }}>
            <Card sx={{ p: 2, cursor: "pointer", "&:hover": { boxShadow: 3 } }} onClick={() => setSel(o)}>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
                <Typography variant="h6">#{o.order_no}</Typography>
                <StatusChip status={o.status} />
                <Box sx={{ flex: 1 }} />
                <Typography variant="body2" color="text.secondary">{timeOf(o.created_at)} · {minsSince(o.created_at)}′</Typography>
              </Stack>
              <Typography sx={{ fontWeight: 700 }}>{o.customer_name ?? "—"} · {o.customer_phone}</Typography>
              <Typography variant="body2" color="text.secondary" noWrap>{o.address ?? t("pickup")}</Typography>
              <Stack direction="row" sx={{ mt: 1, alignItems: "center", justifyContent: "space-between" }}>
                <Typography variant="body2" color="text.secondary">{o.rider_name ?? (o.type === "delivery" ? t("no_rider") : "")}</Typography>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <Typography variant="caption" color={o.payment_status === "paid" ? "success.main" : "warning.main"} sx={{ fontWeight: 800 }}>
                    {o.payment_status === "paid" ? t("paid") : t("unpaid")}
                  </Typography>
                  <Money value={o.total} />
                </Stack>
              </Stack>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Dialog open={!!current} onClose={() => setSel(null)} fullWidth maxWidth="sm">
        {current && (
          <>
            <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>#{current.order_no} <StatusChip status={current.status} /></DialogTitle>
            <DialogContent>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Typography sx={{ fontWeight: 800, flex: 1 }}>{current.customer_name ?? "—"} · {current.customer_phone}</Typography>
                {current.customer_phone && <IconButton href={`tel:${current.customer_phone}`} color="primary"><Icon icon={Call02Icon} /></IconButton>}
              </Stack>
              <Typography color="text.secondary">{current.address}</Typography>
              {current.type === "delivery" && (
                <TextField select label={t("rider")} value={current.rider_id ?? ""} onChange={(e) => rider(current, e.target.value)} sx={{ mt: 2 }}>
                  <MenuItem value="">{t("no_rider")}</MenuItem>
                  {riders.map((r) => <MenuItem key={r.id} value={r.id}>{r.name}{r.phone ? ` · ${r.phone}` : ""}</MenuItem>)}
                </TextField>
              )}
              <Divider sx={{ my: 2 }} />
              {current.items.map((i) => <Typography key={i.id} sx={{ textDecoration: i.status === "cancelled" ? "line-through" : "none" }}>{i.qty}× {nm(i, lang)}</Typography>)}
              {current.note && <Typography color="warning.main" sx={{ mt: 1 }}>{current.note}</Typography>}
              <Divider sx={{ my: 2 }} />
              <TotalsTable rows={orderTotals(current, t)} />
              <Typography variant="body2" sx={{ mt: 1 }}>{t(current.payment_method ?? "cash")}{current.payment_ref ? ` · ${current.payment_ref}` : ""} · {current.payment_status === "paid" ? t("paid") : t("unpaid")}</Typography>
            </DialogContent>
            <DialogActions sx={{ flexWrap: "wrap", gap: 1, p: 2 }}>
              <IconButton onClick={() => printReceipt(current, branch, lang)} aria-label={t("print")}><Icon icon={PrinterIcon} /></IconButton>
              {ACTIVE.includes(current.status) && current.status !== "pending" && (
                <Button color="error" onClick={() => confirm(`${t("cancel")} #${current.order_no}?`) && status(current, "cancelled")}>{t("cancel")}</Button>
              )}
              <Box sx={{ flex: 1 }} />
              {current.payment_status === "unpaid" && current.status !== "cancelled" && current.status !== "pending" && (
                <Button variant="outlined" onClick={() => setSettle(current)}>{t("settle")}</Button>
              )}
              {current.type === "delivery" && ["new", "preparing", "ready"].includes(current.status) && (
                <Button variant="contained" onClick={() => status(current, "out_for_delivery")}>{t("send_out")}</Button>
              )}
              {current.type === "delivery" && current.status === "out_for_delivery" && (
                <Button variant="contained" color="success" onClick={() => status(current, "delivered")}>{t("mark_delivered")}</Button>
              )}
              {current.type === "takeaway" && current.status === "ready" && (
                <Button variant="contained" onClick={() => status(current, "served")}>{t("served")}</Button>
              )}
            </DialogActions>
          </>
        )}
      </Dialog>

      <SettleDialog orders={settle ? [settle] : []} open={!!settle} onClose={() => setSettle(null)} onDone={mutate} />
      <PhoneOrderDialog open={create} onClose={() => setCreate(false)} onDone={() => { setCreate(false); mutate(); }} deliveryCharge={branch.delivery_charge} />
    </Box>
  );
}

/** Staff-created phone order for delivery. */
function PhoneOrderDialog({ open, onClose, onDone, deliveryCharge }: { open: boolean; onClose: () => void; onDone: () => void; deliveryCharge: number }) {
  const { t, te, lang } = useT();
  const toast = useToast();
  const { data: dishes = [] } = useSWR<Dish[]>(open ? "/menu-items" : null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [charge, setCharge] = useState(String(deliveryCharge));
  const [method, setMethod] = useState<PayMethod>("cash");
  const [lines, setLines] = useState<{ dish: Dish; qty: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const sub = lines.reduce((a, l) => a + l.dish.price * l.qty, 0);

  const submit = async () => {
    setBusy(true);
    try {
      await api.post("/orders", {
        type: "delivery", customer_name: name, customer_phone: phone, address, note, lang,
        delivery_charge: Number(charge) || 0, payment_method: method, items: lines.map((l) => ({ id: l.dish.id, qty: l.qty })),
      });
      setLines([]); setName(""); setPhone(""); setAddress(""); setNote("");
      onDone();
    } catch (e) {
      toast(te(errorCode(e)), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{t("new_delivery")}</DialogTitle>
      <DialogContent>
        <Grid container spacing={1.5} sx={{ mt: 0.5 }}>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label={t("customer")} value={name} onChange={(e) => setName(e.target.value)} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label={t("phone")} value={phone} onChange={(e) => setPhone(e.target.value)} required /></Grid>
          <Grid size={12}><TextField label={t("address")} value={address} onChange={(e) => setAddress(e.target.value)} required /></Grid>
          <Grid size={12}>
            <Autocomplete options={dishes.filter((d) => d.is_available)} getOptionLabel={(d) => `${nm(d, lang)} · ${money(d.price)}`} value={null}
              onChange={(_, d) => d && setLines((ls) => ls.some((l) => l.dish.id === d.id) ? ls.map((l) => l.dish.id === d.id ? { ...l, qty: l.qty + 1 } : l) : [...ls, { dish: d, qty: 1 }])}
              renderInput={(p) => <TextField {...p} label={`${t("add")} ${t("dishes").toLowerCase()}`} />} />
          </Grid>
        </Grid>
        <Stack spacing={1} sx={{ my: 2 }}>
          {lines.map((l) => (
            <Stack key={l.dish.id} direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <TextField type="number" value={l.qty} sx={{ width: 80 }}
                onChange={(e) => setLines((ls) => ls.map((x) => x.dish.id === l.dish.id ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x))} />
              <Typography sx={{ flex: 1 }}>{nm(l.dish, lang)}</Typography>
              <Money value={l.dish.price * l.qty} />
              <IconButton size="small" onClick={() => setLines((ls) => ls.filter((x) => x.dish.id !== l.dish.id))}><Icon icon={Delete02Icon} size={18} /></IconButton>
            </Stack>
          ))}
        </Stack>
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 6 }}><TextField label={t("delivery_charge")} type="number" value={charge} onChange={(e) => setCharge(e.target.value)} /></Grid>
          <Grid size={{ xs: 6 }}>
            <TextField select label={t("payment")} value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>
              {(["cash", "bkash", "nagad", "card"] as PayMethod[]).map((m) => <MenuItem key={m} value={m}>{t(m)}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={12}><TextField label={t("note")} value={note} onChange={(e) => setNote(e.target.value)} /></Grid>
        </Grid>
        <Typography variant="h6" sx={{ mt: 2, textAlign: "right" }}>{money(sub + (Number(charge) || 0))} <Typography component="span" variant="caption" color="text.secondary">+ {t("vat")}</Typography></Typography>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} color="inherit">{t("cancel")}</Button>
        <Button variant="contained" disabled={busy || !lines.length || !phone || !address} onClick={submit}>{t("send_order")}</Button>
      </DialogActions>
    </Dialog>
  );
}
