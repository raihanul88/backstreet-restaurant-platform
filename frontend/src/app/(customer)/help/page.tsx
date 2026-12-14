"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Call02Icon, Clock01Icon, Facebook01Icon, Location01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { useCustomer } from "@/features/customer/CustomerProvider";
import { PageContainer } from "@/features/customer/pieces";
import { DAYS, todayKey } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";

const MAP = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Rongdhonu Food Court, Daffodil International University");

export default function HelpPage() {
  const { menu } = useCustomer();
  const { t } = useT();
  const b = menu?.branch;
  const today = todayKey();

  return (
    <PageContainer>
      <Box sx={{ maxWidth: 640, mx: "auto" }}>
        <Typography variant="h4" component="h1" sx={{ mb: 2 }}>{t("help")}</Typography>
        <Card sx={{ p: 2.5, mb: 2 }}>
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}><Icon icon={Location01Icon} /><Typography>{b?.address ?? "Rongdhonu Food Court, DIU"}</Typography></Stack>
            <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }} useFlexGap>
              {b?.phone && <Button variant="contained" href={`tel:${b.phone}`} startIcon={<Icon icon={Call02Icon} size={18} />}>{b.phone}</Button>}
              <Button variant="outlined" href={MAP} target="_blank" rel="noopener" startIcon={<Icon icon={Location01Icon} size={18} />}>Google Maps</Button>
              {b?.facebook_url && <Button variant="outlined" href={b.facebook_url} target="_blank" rel="noopener" startIcon={<Icon icon={Facebook01Icon} size={18} />}>Facebook</Button>}
            </Stack>
          </Stack>
        </Card>
        <Card sx={{ p: 2.5 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}><Icon icon={Clock01Icon} /><Typography variant="h6">{t("opening_hours")}</Typography></Stack>
          {DAYS.map((d) => {
            const h = b?.opening_hours[d];
            return (
              <Stack key={d} direction="row" sx={{ justifyContent: "space-between", py: 0.75, fontWeight: d === today ? 800 : 400, color: d === today ? "primary.main" : "inherit" }}>
                <Typography sx={{ textTransform: "capitalize", fontWeight: "inherit" }}>{d}</Typography>
                <Typography sx={{ fontWeight: "inherit" }}>{!h || h.closed ? t("closed_today") : `${h.open} – ${h.close}`}</Typography>
              </Stack>
            );
          })}
        </Card>
      </Box>
    </PageContainer>
  );
}
