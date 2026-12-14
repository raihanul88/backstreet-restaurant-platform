"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import useSWR from "swr";
import { ChefHatIcon } from "@hugeicons/core-free-icons";
import { useToast } from "@/components/ToastProvider";
import { EmptyState } from "@/components/ui";
import { api, errorCode } from "@/lib/api";
import { beep, useServerEvents, useTick } from "@/lib/hooks";
import { minsSince, nm, timeOf } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { Order } from "@/lib/types";

/** Kitchen display: tickets without prices, oldest first, colour-coded by waiting time. */
export default function KitchenPage() {
  const { t, te, lang } = useT();
  const toast = useToast();
  useTick(15000);
  const { data: orders = [], mutate } = useSWR<Order[]>("/orders?status=new,preparing,ready", { refreshInterval: 20000 });
  const live = useServerEvents((type) => {
    if (type.startsWith("order")) mutate();
    if (type === "order.created") beep();
  });

  const tickets = [...orders].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const act = async (fn: () => Promise<unknown>) => {
    try { await fn(); mutate(); } catch (e) { toast(te(errorCode(e)), "error"); }
  };
  const setStatus = (o: Order, status: string) => act(() => api.patch(`/orders/${o.id}/status`, { status }));
  const toggleItem = (id: string, done: boolean) => act(() => api.patch(`/order-items/${id}/status`, { status: done ? "preparing" : "ready" }));

  return (
    <Box sx={{ p: { xs: 1.5, md: 2.5 } }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 2 }}>
        <Typography variant="h5" sx={{ flex: 1 }}>{t("kitchen")}</Typography>
        <Chip size="small" color={live ? "success" : "default"} label={live ? "Live" : "…"} />
        <Chip label={`${tickets.length}`} color="primary" />
      </Stack>
      {tickets.length === 0 && <EmptyState icon={ChefHatIcon} title={t("nothing_cooking")} />}
      <Grid container spacing={2}>
        {tickets.map((o) => {
          const m = minsSince(o.created_at);
          const tone = o.status === "ready" ? "success.main" : m >= 20 ? "error.main" : m >= 10 ? "warning.main" : "info.main";
          return (
            <Grid key={o.id} size={{ xs: 12, sm: 6, md: 4, xl: 3 }}>
              <Card sx={{ borderTop: 6, borderTopColor: tone, height: "100%", display: "flex", flexDirection: "column" }}>
                <Stack direction="row" sx={{ p: 1.5, alignItems: "center" }}>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="h5">#{o.order_no}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {o.table_number ? t("table_n", { n: o.table_number }) : t(o.type === "delivery" ? "delivery" : "takeaway")} · {timeOf(o.created_at)}
                    </Typography>
                  </Box>
                  <Typography variant="h5" sx={{ color: tone, fontWeight: 800 }}>{m}′</Typography>
                </Stack>
                {o.note && <Alert severity="warning" sx={{ mx: 1.5, py: 0 }}>{o.note}</Alert>}
                <Box sx={{ px: 0.5, py: 1, flex: 1 }}>
                  {o.items.filter((i) => i.status !== "cancelled").map((i) => {
                    const done = i.status === "ready" || i.status === "served";
                    return (
                      <Stack key={i.id} direction="row" sx={{ alignItems: "center" }}>
                        <Checkbox checked={done} onChange={() => toggleItem(i.id, done)} />
                        <Typography sx={{ fontWeight: 800, fontSize: 18, textDecoration: done ? "line-through" : "none", opacity: done ? 0.5 : 1 }}>
                          {i.qty}× {nm(i, lang)}
                        </Typography>
                        {i.note && <Chip size="small" label={i.note} sx={{ ml: 1 }} />}
                      </Stack>
                    );
                  })}
                </Box>
                <Stack direction="row" spacing={1} sx={{ p: 1.5, pt: 0 }}>
                  {o.status === "new" && <Button fullWidth variant="outlined" size="large" onClick={() => setStatus(o, "preparing")}>{t("start")}</Button>}
                  {o.status !== "ready" && <Button fullWidth variant="contained" size="large" color="success" onClick={() => setStatus(o, "ready")}>{t("mark_ready")}</Button>}
                  {o.status === "ready" && o.type !== "delivery" && <Button fullWidth variant="contained" size="large" onClick={() => setStatus(o, "served")}>{t("served")}</Button>}
                </Stack>
              </Card>
            </Grid>
          );
        })}
      </Grid>
    </Box>
  );
}
