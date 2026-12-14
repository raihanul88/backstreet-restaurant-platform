"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useRouter } from "next/navigation";
import { Coupon01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { EmptyState } from "@/components/ui";
import { useCustomer } from "@/features/customer/CustomerProvider";
import { PageContainer } from "@/features/customer/pieces";
import { money, nm } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";

export default function OffersPage() {
  const { menu, setPromoCode, item } = useCustomer();
  const { t, lang } = useT();
  const toast = useToast();
  const router = useRouter();
  const offers = menu?.offers ?? [];

  return (
    <PageContainer>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>{t("offers")}</Typography>
      {menu && offers.length === 0 && <EmptyState icon={Coupon01Icon} title={t("no_offers")} />}
      <Grid container spacing={2}>
        {offers.map((o) => (
          <Grid key={o.code} size={{ xs: 12, sm: 6, md: 4 }}>
            <Card sx={{ display: "flex", overflow: "hidden", height: "100%" }}>
              <Box sx={{ width: 110, flexShrink: 0, bgcolor: "primary.main", color: "primary.contrastText", display: "grid", placeItems: "center", textAlign: "center", p: 1,
                backgroundImage: "radial-gradient(circle at 100% 50%, transparent 10px, transparent 10px)" }}>
                <div>
                  <Typography variant="h4" sx={{ fontFamily: "var(--font-display)" }}>{o.kind === "percent" ? `${o.value}%` : money(o.value)}</Typography>
                  <Typography variant="overline">{t("off")}</Typography>
                </div>
              </Box>
              <Stack spacing={0.5} sx={{ p: 2, flex: 1, borderLeft: 2, borderStyle: "dashed", borderColor: "divider" }}>
                <Typography variant="h6" sx={{ letterSpacing: 1.5 }}>{o.code}</Typography>
                {o.min_order > 0 && <Typography variant="body2" color="text.secondary">{t("min_order", { v: money(o.min_order) })}</Typography>}
                {o.max_discount && <Typography variant="body2" color="text.secondary">{t("up_to", { v: money(o.max_discount) })}</Typography>}
                {o.item_ids.length > 0 && (
                  <Typography variant="body2" color="text.secondary" noWrap>{o.item_ids.map((id) => nm(item(id), lang)).filter(Boolean).join(", ")}</Typography>
                )}
                {o.ends_at && <Typography variant="caption" color="warning.main">{t("ends", { d: new Date(o.ends_at).toLocaleDateString() })}</Typography>}
                <Box sx={{ flex: 1 }} />
                <Button size="small" variant="contained" startIcon={<Icon icon={Coupon01Icon} size={16} />} sx={{ alignSelf: "flex-start", mt: 1 }}
                  onClick={() => { setPromoCode(o.code); toast(t("copied")); router.push("/menu"); }}>
                  {t("use_code")}
                </Button>
              </Stack>
            </Card>
          </Grid>
        ))}
      </Grid>
    </PageContainer>
  );
}
