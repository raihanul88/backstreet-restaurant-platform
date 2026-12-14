"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { BarChart } from "@mui/x-charts/BarChart";
import { PieChart } from "@mui/x-charts/PieChart";
import { useState } from "react";
import useSWR from "swr";
import { Download01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { money, nm, ymd } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { DictKey } from "@/lib/i18n/dictionary";
import type { Report } from "@/lib/types";

const PALETTE = ["#8E1B22", "#C99A2E", "#2E7D4F", "#3B6EA8", "#D9822B", "#7A4E9C"];

function range(kind: "today" | "yesterday" | "last_7" | "last_30") {
  const d = new Date();
  const back = (n: number) => { const x = new Date(d); x.setDate(d.getDate() - n); return ymd(x); };
  if (kind === "today") return [ymd(d), ymd(d)];
  if (kind === "yesterday") return [back(1), back(1)];
  return [back(kind === "last_7" ? 6 : 29), ymd(d)];
}

export default function ReportsPage() {
  const { t, lang } = useT();
  const [[from, to], setRange] = useState(() => range("today"));
  const { data: r } = useSWR<Report>(`/reports?from=${from}&to=${to}`);

  const csv = () => {
    if (!r) return;
    const rows = [["Metric", "Value"], ["From", from], ["To", to], ...Object.entries(r.kpi).map(([k, v]) => [k, String(v)]), [],
      ["Dish", "Qty", "Sales"], ...r.top_dishes.map((d) => [d.name_en, String(d.qty), String(d.sales)]), [],
      ["Day", "Orders", "Sales"], ...r.by_day.map((b) => [b.key, String(b.orders), String(b.sales)])];
    const blob = new Blob([rows.map((x) => x.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `backstreet-report-${from}_${to}.csv`;
    a.click();
  };

  const kpis: [DictKey, string][] = r ? [
    ["sales", money(r.kpi.sales)], ["orders", String(r.kpi.orders)], ["avg_order", money(r.kpi.avg)],
    ["discount", money(r.kpi.discounts)], ["vat", money(r.kpi.vat)], ["unpaid", money(r.kpi.unpaid)],
    ["cancelled_orders", `${r.cancelled.count} · ${money(r.cancelled.amount)}`], ["avg_cook", r.kitchen.avg_cook_min != null ? `${r.kitchen.avg_cook_min} ${t("min")}` : "—"],
  ] : [];

  return (
    <Box sx={{ p: { xs: 1.5, md: 2.5 }, maxWidth: 1400, mx: "auto", width: "100%" }}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ mb: 2, alignItems: { md: "center" } }}>
        <Typography variant="h5" sx={{ flex: 1 }}>{t("reports")}</Typography>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }} useFlexGap>
          {(["today", "yesterday", "last_7", "last_30"] as const).map((k) => {
            const [a, b] = range(k);
            return <Chip key={k} label={t(k)} color={a === from && b === to ? "primary" : "default"} onClick={() => setRange([a, b])} />;
          })}
        </Stack>
        <Stack direction="row" spacing={1}>
          <TextField type="date" label={t("from")} value={from} onChange={(e) => setRange([e.target.value, to])} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 160 }} />
          <TextField type="date" label={t("to")} value={to} onChange={(e) => setRange([from, e.target.value])} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 160 }} />
          <Button variant="outlined" startIcon={<Icon icon={Download01Icon} size={18} />} onClick={csv} disabled={!r}>CSV</Button>
        </Stack>
      </Stack>

      {!r ? (
        <Grid container spacing={2}>{[...Array(8)].map((_, i) => <Grid key={i} size={{ xs: 6, md: 3 }}><Skeleton variant="rounded" height={96} sx={{ borderRadius: 5 }} /></Grid>)}</Grid>
      ) : (
        <>
          <Grid container spacing={2}>
            {kpis.map(([k, v], i) => (
              <Grid key={k} size={{ xs: 6, md: 3 }}>
                <Card sx={{ p: 2, height: "100%", ...(i === 0 ? { bgcolor: "primary.main", color: "primary.contrastText", borderColor: "primary.main" } : {}) }}>
                  <Typography variant="body2" sx={{ opacity: 0.75, fontWeight: 600 }}>{t(k)}</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800, mt: 0.5 }}>{v}</Typography>
                </Card>
              </Grid>
            ))}
          </Grid>

          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, lg: 8 }}>
              <Card sx={{ p: 2 }}>
                <Typography variant="h6">{r.by_day.length > 1 ? t("sales_by_day") : t("sales_by_hour")}</Typography>
                {(r.by_day.length > 1 ? r.by_day : r.by_hour).length > 0 ? (
                  <BarChart height={280} colors={[PALETTE[0]]} borderRadius={8}
                    xAxis={[{ scaleType: "band", data: (r.by_day.length > 1 ? r.by_day : r.by_hour).map((b) => (r.by_day.length > 1 ? b.key.slice(5) : `${b.key}:00`)) }]}
                    series={[{ data: (r.by_day.length > 1 ? r.by_day : r.by_hour).map((b) => b.sales), label: t("sales"), valueFormatter: (v) => money(v) }]}
                    hideLegend />
                ) : <Typography color="text.secondary" sx={{ py: 8, textAlign: "center" }}>{t("no_orders")}</Typography>}
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 4 }}>
              <Card sx={{ p: 2, height: "100%" }}>
                <Typography variant="h6">{t("by_payment")}</Typography>
                <PieChart height={240} colors={PALETTE}
                  series={[{ innerRadius: 50, paddingAngle: 2, cornerRadius: 6, valueFormatter: (v) => money(v.value),
                    data: r.by_payment.map((b, i) => ({ id: i, value: b.sales, label: b.key in { cash: 1, bkash: 1, nagad: 1, card: 1, unpaid: 1 } ? t(b.key as DictKey) : b.key })) }]} />
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 4 }}>
              <Card sx={{ p: 2, height: "100%" }}>
                <Typography variant="h6">{t("by_type")}</Typography>
                <PieChart height={240} colors={PALETTE}
                  series={[{ innerRadius: 50, paddingAngle: 2, cornerRadius: 6, valueFormatter: (v) => money(v.value),
                    data: r.by_type.map((b, i) => ({ id: i, value: b.sales, label: t(b.key as DictKey) })) }]} />
              </Card>
            </Grid>
            <Grid size={{ xs: 12, lg: 8 }}>
              <Card sx={{ p: 2 }}>
                <Typography variant="h6">{t("by_category")}</Typography>
                {r.by_category.length > 0 && (
                  <BarChart height={240} layout="horizontal" colors={[PALETTE[1]]} borderRadius={8}
                    yAxis={[{ scaleType: "band", data: r.by_category.map((c) => nm(c, lang)), width: 120 }]}
                    series={[{ data: r.by_category.map((c) => c.sales), label: t("sales"), valueFormatter: (v) => money(v) }]} hideLegend />
                )}
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 2 }}>
                <Typography variant="h6" sx={{ mb: 1 }}>{t("top_dishes")}</Typography>
                <Table size="small">
                  <TableHead><TableRow><TableCell /><TableCell>{t("dishes")}</TableCell><TableCell align="right">{t("qty")}</TableCell><TableCell align="right">{t("sales")}</TableCell></TableRow></TableHead>
                  <TableBody>
                    {r.top_dishes.map((d, i) => (
                      <TableRow key={i}><TableCell>{i + 1}</TableCell><TableCell>{nm(d, lang)}</TableCell><TableCell align="right">{d.qty}</TableCell><TableCell align="right">{money(d.sales)}</TableCell></TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 2 }}>
                <Typography variant="h6" sx={{ mb: 1 }}>{t("by_staff")}</Typography>
                <Table size="small">
                  <TableHead><TableRow><TableCell>{t("staff")}</TableCell><TableCell align="right">{t("orders")}</TableCell><TableCell align="right">{t("sales")}</TableCell></TableRow></TableHead>
                  <TableBody>
                    {r.staff.map((s, i) => (
                      <TableRow key={i}><TableCell>{s.name}</TableCell><TableCell align="right">{s.orders}</TableCell><TableCell align="right">{money(s.sales)}</TableCell></TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: "wrap" }} useFlexGap>
                  <Chip label={`${t("delivery")}: ${r.delivery.count} · ${money(r.delivery.sales)}${r.delivery.avg_min != null ? ` · ${r.delivery.avg_min}′` : ""}`} />
                  <Chip color={r.kitchen.late ? "warning" : "default"} label={`${t("late_orders")}: ${r.kitchen.late}`} />
                  {r.slowest && <Chip label={`🐢 ${nm(r.slowest, lang)} · ${r.slowest.min}′`} />}
                </Stack>
              </Card>
            </Grid>
          </Grid>
        </>
      )}
    </Box>
  );
}
