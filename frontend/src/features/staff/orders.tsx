"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { Globe02Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { TotalsTable } from "@/components/ui";
import { api, errorCode } from "@/lib/api";
import { dateTimeOf, minsSince, money, nm } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { DictKey } from "@/lib/i18n/dictionary";
import type { Branch, Order, PayMethod } from "@/lib/types";

export function orderTotals(o: Order, tt: (k: DictKey) => string) {
  return [
    [tt("subtotal"), o.subtotal],
    ...(o.discount ? [[`${tt("discount")}${o.promo_code ? ` (${o.promo_code})` : ""}`, -o.discount]] : []),
    ...(o.vat ? [[tt("vat"), o.vat]] : []),
    ...(o.service_charge ? [[tt("service_charge"), o.service_charge]] : []),
    ...(o.delivery_charge ? [[tt("delivery_charge"), o.delivery_charge]] : []),
    [tt("total"), o.total, true],
  ] as [string, number, boolean?][];
}

/** Banner + dialog for website orders waiting for the counter (POS and Delivery). */
export function WebOrdersBar({ orders, onChange }: { orders: Order[]; onChange: () => void }) {
  const { t, te, lang } = useT();
  const toast = useToast();
  const [open, setOpen] = useState<Order | null>(null);
  const [reason, setReason] = useState("");
  const pending = orders.filter((o) => o.status === "pending");
  if (!pending.length) return null;

  const act = async (kind: "accept" | "paid" | "reject") => {
    if (!open) return;
    try {
      if (kind === "reject") await api.post(`/orders/${open.id}/reject`, { reason });
      else await api.post(`/orders/${open.id}/accept`, { paid: kind === "paid" });
      setOpen(null);
      setReason("");
      onChange();
    } catch (e) {
      toast(te(errorCode(e)), "error");
    }
  };

  return (
    <>
      <Alert severity="warning" icon={<Icon icon={Globe02Icon} />} className="no-print" sx={{ borderRadius: 3, mb: 2, alignItems: "center", animation: "bs-pulse 2s infinite" }}
        action={<Stack direction="row" spacing={1}>{pending.map((o) => <Button key={o.id} size="small" variant="contained" color="warning" onClick={() => setOpen(o)}>#{o.order_no}</Button>)}</Stack>}>
        <b>{t("web_orders")}</b> · {pending.length}
      </Alert>
      <Dialog open={!!open} onClose={() => setOpen(null)} fullWidth maxWidth="xs">
        {open && (
          <>
            <DialogTitle>#{open.order_no} · {t(open.type === "delivery" ? "delivery" : "pickup")}</DialogTitle>
            <DialogContent>
              <Typography sx={{ fontWeight: 700 }}>{open.customer_name ?? "—"} · {open.customer_phone}</Typography>
              {open.address && <Typography color="text.secondary">{open.address}</Typography>}
              <Typography variant="caption" color="text.secondary">{dateTimeOf(open.created_at)} · {t("min_ago", { n: minsSince(open.created_at) })}</Typography>
              <Divider sx={{ my: 1.5 }} />
              {open.items.map((i) => <Typography key={i.id}>{i.qty}× {nm(i, lang)}</Typography>)}
              {open.note && <Alert severity="info" sx={{ mt: 1.5 }}>{open.note}</Alert>}
              <Divider sx={{ my: 1.5 }} />
              <TotalsTable rows={orderTotals(open, t)} />
              <Chip sx={{ mt: 1.5 }} label={`${t(open.payment_method ?? "cash")}${open.payment_ref ? ` · ${open.payment_ref}` : ""}`} color={open.payment_method === "cash" ? "default" : "secondary"} />
              <TextField label={t("reject_reason")} value={reason} onChange={(e) => setReason(e.target.value)} sx={{ mt: 2 }} />
            </DialogContent>
            <DialogActions sx={{ flexWrap: "wrap", gap: 1, p: 2 }}>
              <Button color="error" onClick={() => act("reject")}>{t("reject")}</Button>
              <Box sx={{ flex: 1 }} />
              {open.payment_method !== "cash" && <Button variant="outlined" onClick={() => act("paid")}>{t("accept_paid")}</Button>}
              <Button variant="contained" onClick={() => act("accept")}>{t("accept")}</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}

/** Take payment for one or more bills. */
export function SettleDialog({ orders, open, onClose, onDone }: { orders: Order[]; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t, te } = useT();
  const toast = useToast();
  const [method, setMethod] = useState<PayMethod>("cash");
  const [ref, setRef] = useState("");
  const [received, setReceived] = useState("");
  const [busy, setBusy] = useState(false);
  const total = orders.reduce((a, o) => a + (o.payment_status === "paid" ? 0 : o.total), 0);
  const change = Number(received) - total;

  const settle = async () => {
    setBusy(true);
    try {
      await api.post("/orders/settle", { order_ids: orders.map((o) => o.id), method, ref });
      toast(t("bill_settled"));
      onDone();
      onClose();
    } catch (e) {
      toast(te(errorCode(e)), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t("settle")} · {orders.map((o) => `#${o.order_no}`).join(", ")}</DialogTitle>
      <DialogContent>
        <Typography variant="h3" sx={{ textAlign: "center", my: 2, fontFamily: "var(--font-display)" }}>{money(total)}</Typography>
        <ToggleButtonGroup exclusive fullWidth color="primary" value={method} onChange={(_, v) => v && setMethod(v)}>
          {(["cash", "bkash", "nagad", "card"] as PayMethod[]).map((m) => <ToggleButton key={m} value={m}>{t(m)}</ToggleButton>)}
        </ToggleButtonGroup>
        {method === "cash" ? (
          <>
            <TextField label="Received" type="number" value={received} onChange={(e) => setReceived(e.target.value)} sx={{ mt: 2 }} />
            {received && change >= 0 && <Typography sx={{ mt: 1, fontWeight: 800 }} color="success.main">Change: {money(change)}</Typography>}
          </>
        ) : (
          <TextField label={t("ref")} value={ref} onChange={(e) => setRef(e.target.value)} sx={{ mt: 2 }} />
        )}
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} color="inherit">{t("cancel")}</Button>
        <Button variant="contained" size="large" onClick={settle} disabled={busy}>{t("settle")}</Button>
      </DialogActions>
    </Dialog>
  );
}

/** Opens an 80 mm customer slip in a print window. */
export function printReceipt(o: Order, branch: Branch, lang: "en" | "bn" | "zh") {
  const w = window.open("", "_blank", "width=380,height=640");
  if (!w) return;
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const row = (a: string, b: string, strong = false) => `<tr${strong ? ' style="font-weight:700;font-size:15px"' : ""}><td>${esc(a)}</td><td style="text-align:right">${esc(b)}</td></tr>`;
  const lines = o.items.filter((i) => i.status !== "cancelled").map((i) => row(`${i.qty}× ${nm(i, lang)}`, money(i.qty * i.unit_price))).join("");
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>#${o.order_no}</title>
  <style>@page{size:80mm auto;margin:4mm}body{font:13px/1.4 system-ui,sans-serif;width:72mm;margin:0 auto;color:#000}
  h1{font-size:18px;text-align:center;margin:0}p{text-align:center;margin:2px 0}table{width:100%;border-collapse:collapse}
  td{padding:2px 0;vertical-align:top}hr{border:0;border-top:1px dashed #000;margin:6px 0}</style></head><body>
  <h1>${esc(branch.name)}</h1><p>${esc(branch.address ?? "")}</p>${branch.phone ? `<p>${esc(branch.phone)}</p>` : ""}<hr>
  <p><b>#${o.order_no}</b> · ${esc(dateTimeOf(o.created_at))}${o.table_number ? ` · Table ${o.table_number}` : ""}</p>
  ${o.customer_name || o.customer_phone ? `<p>${esc([o.customer_name, o.customer_phone].filter(Boolean).join(" · "))}</p>` : ""}
  ${o.address ? `<p>${esc(o.address)}</p>` : ""}<hr><table>${lines}</table><hr><table>
  ${row("Subtotal", money(o.subtotal))}${o.discount ? row(`Discount${o.promo_code ? ` (${o.promo_code})` : ""}`, "-" + money(o.discount)) : ""}
  ${o.vat ? row("VAT", money(o.vat)) : ""}${o.service_charge ? row("Service", money(o.service_charge)) : ""}${o.delivery_charge ? row("Delivery", money(o.delivery_charge)) : ""}
  ${row("TOTAL", money(o.total), true)}</table><hr>
  <p>${o.payment_status === "paid" ? `PAID · ${(o.payment_method ?? "cash").toUpperCase()}${o.payment_ref ? ` · ${esc(o.payment_ref)}` : ""}` : "UNPAID"}</p>
  <p style="margin-top:8px">Thank you! Come again ♥</p><script>window.onload=()=>{window.print();setTimeout(()=>window.close(),300)}</script></body></html>`);
  w.document.close();
}
