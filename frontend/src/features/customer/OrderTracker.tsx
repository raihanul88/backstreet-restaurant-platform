"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Divider from "@mui/material/Divider";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Step from "@mui/material/Step";
import StepLabel from "@mui/material/StepLabel";
import Stepper from "@mui/material/Stepper";
import Typography from "@mui/material/Typography";
import useSWR from "swr";
import { EmptyState, StatusChip, TotalsTable } from "@/components/ui";
import { api } from "@/lib/api";
import { money, nm, timeOf } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { OrderStatus, PublicOrder } from "@/lib/types";

const FINAL: OrderStatus[] = ["served", "delivered", "paid", "cancelled"];

/** Live order tracking used by the website and the QR table menu. */
export default function OrderTracker({ publicId }: { publicId: string }) {
  const { t, lang } = useT();
  const { data: o, error, mutate } = useSWR<PublicOrder>(`/public/orders/${publicId}`, {
    refreshInterval: (d) => (d && FINAL.includes(d.status) ? 0 : 5000),
  });

  if (error) return <EmptyState title={t("no_orders")} />;
  if (!o) return <Skeleton variant="rounded" height={360} sx={{ borderRadius: 5 }} />;

  const steps: OrderStatus[] = o.source === "web"
    ? ["pending", "new", "preparing", "ready", o.type === "delivery" ? "out_for_delivery" : "served"]
    : ["new", "preparing", "ready", "served"];
  const order: OrderStatus[] = ["pending", "new", "preparing", "ready", "out_for_delivery", "delivered", "served", "paid"];
  const active = o.status === "paid" || o.status === "delivered" ? steps.length : Math.max(0, steps.findIndex((s) => order.indexOf(s) >= order.indexOf(o.status)));
  const payTest = async (m: "bkash" | "nagad") => { await api.post(`/public/orders/${publicId}/pay-test`, { method: m }); mutate(); };

  return (
    <Card>
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <Typography variant="h5">{t("order_no", { n: o.order_no })}</Typography>
            <Typography variant="body2" color="text.secondary">
              {timeOf(o.created_at)}{o.table ? ` · ${t("table_n", { n: o.table })}` : ""}{o.address ? ` · ${o.address}` : ""}
            </Typography>
          </div>
          <StatusChip status={o.status} size="medium" />
        </Stack>

        {o.status === "cancelled" ? (
          <Alert severity="error" sx={{ mt: 2, borderRadius: 3 }}>{t("st_cancelled")}{o.cancel_reason ? ` — ${o.cancel_reason}` : ""}</Alert>
        ) : (
          <Stepper activeStep={active} alternativeLabel sx={{ my: 3, "& .MuiStepLabel-label": { fontSize: 12 } }}>
            {steps.map((s) => <Step key={s}><StepLabel>{t(`st_${s}`)}</StepLabel></Step>)}
          </Stepper>
        )}

        <Stack spacing={1} divider={<Divider flexItem />}>
          {o.items.map((it, i) => (
            <Stack key={i} direction="row" sx={{ justifyContent: "space-between" }}>
              <Typography>{it.qty}× {nm(it, lang)}</Typography>
              <Typography sx={{ fontWeight: 600 }}>{money(it.qty * it.unit_price)}</Typography>
            </Stack>
          ))}
        </Stack>
        <Divider sx={{ my: 2 }} />
        <TotalsTable rows={[
          [t("subtotal"), o.subtotal],
          ...(o.discount ? [[`${t("discount")}${o.promo_code ? ` (${o.promo_code})` : ""}`, -o.discount] as [string, number]] : []),
          ...(o.vat ? [[t("vat"), o.vat] as [string, number]] : []),
          ...(o.service_charge ? [[t("service_charge"), o.service_charge] as [string, number]] : []),
          ...(o.delivery_charge ? [[t("delivery_charge"), o.delivery_charge] as [string, number]] : []),
          [t("total"), o.total, true],
        ]} />
        <Stack direction="row" spacing={1} sx={{ mt: 2, alignItems: "center", flexWrap: "wrap" }} useFlexGap>
          <Typography variant="body2" color={o.payment_status === "paid" ? "success.main" : "text.secondary"} sx={{ fontWeight: 700 }}>
            {o.payment_status === "paid" ? t("paid") : t("unpaid")}{o.payment_method ? ` · ${t(o.payment_method)}` : ""}
          </Typography>
          {o.test_mode && o.payment_status === "unpaid" && o.status !== "cancelled" && (
            <>
              <Button size="small" variant="outlined" onClick={() => payTest("bkash")}>{t("pay_test", { m: "bKash" })}</Button>
              <Button size="small" variant="outlined" onClick={() => payTest("nagad")}>{t("pay_test", { m: "Nagad" })}</Button>
            </>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
