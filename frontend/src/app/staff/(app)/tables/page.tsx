"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { Add01Icon, Delete02Icon, PrinterIcon, Refresh01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { useStaff } from "@/features/staff/StaffProvider";
import { api, errorCode } from "@/lib/api";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { DiningTable } from "@/lib/types";

export default function TablesPage() {
  const { t, te } = useT();
  const toast = useToast();
  const { branch } = useStaff();
  const { data: tables = [], mutate } = useSWR<DiningTable[]>("/tables");
  const [origin, setOrigin] = useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- window is only available after mount
  useEffect(() => setOrigin(window.location.origin), []);
  const run = async (fn: () => Promise<unknown>) => { try { await fn(); mutate(); } catch (e) { toast(te(errorCode(e)), "error"); } };

  return (
    <Box sx={{ p: { xs: 1.5, md: 2.5 }, maxWidth: 1400, mx: "auto", width: "100%" }}>
      <Stack direction="row" spacing={1} className="no-print" sx={{ alignItems: "center", mb: 2 }}>
        <Typography variant="h5" sx={{ flex: 1 }}>{t("tables")}</Typography>
        <Button variant="outlined" startIcon={<Icon icon={PrinterIcon} size={18} />} onClick={() => window.print()}>{t("print_qr")}</Button>
        <Button variant="contained" startIcon={<Icon icon={Add01Icon} size={18} />} onClick={() => run(() => api.post("/tables", {}))}>{t("add_table")}</Button>
      </Stack>
      {origin.includes("localhost") && (
        <Typography variant="body2" color="warning.main" className="no-print" sx={{ mb: 2 }}>
          QR codes point to {origin}. Print them from the live site so customers can reach the menu.
        </Typography>
      )}
      <Grid container spacing={2}>
        {tables.map((tb) => (
          <Grid key={tb.id} size={{ xs: 12, sm: 6, md: 4, lg: 3 }} sx={{ breakInside: "avoid" }}>
            <Card sx={{ p: 2.5, textAlign: "center", "@media print": { border: "2px solid #000", boxShadow: "none" } }}>
              <Typography variant="overline" color="primary">{branch.name}</Typography>
              <Typography variant="h4" sx={{ fontFamily: "var(--font-display)" }}>{t("table_n", { n: tb.number })}</Typography>
              <Box sx={{ my: 1.5, display: "flex", justifyContent: "center", "& svg": { bgcolor: "#fff", p: 1, borderRadius: 2 } }}>
                {origin && (
                  <QRCodeSVG value={`${origin}/t/${tb.qr_token}`} size={180} level="H" marginSize={1}
                    imageSettings={{ src: "/img/logo.png", height: 46, width: 46, excavate: true }} />
                )}
              </Box>
              <Typography variant="body2" color="text.secondary">{t("scan_to_order")}</Typography>
              <Stack direction="row" spacing={1} className="no-print" sx={{ mt: 2, justifyContent: "center", alignItems: "center" }}>
                <TextField label={t("seats")} type="number" defaultValue={tb.seats} sx={{ width: 90 }}
                  onBlur={(e) => Number(e.target.value) !== tb.seats && run(() => api.patch(`/tables/${tb.id}`, { seats: Number(e.target.value) }))} />
                <Tooltip title={t("renew_qr")}>
                  <IconButton onClick={() => confirm(`${t("renew_qr")}? Old printed code for this table will stop working.`) && run(() => api.post(`/tables/${tb.id}/renew-token`))}>
                    <Icon icon={Refresh01Icon} size={18} />
                  </IconButton>
                </Tooltip>
                <Tooltip title={t("delete")}>
                  <IconButton color="error" onClick={() => confirm(`${t("delete")} ${t("table_n", { n: tb.number })}?`) && run(() => api.del(`/tables/${tb.id}`))}>
                    <Icon icon={Delete02Icon} size={18} />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
