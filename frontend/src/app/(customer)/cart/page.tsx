"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DeliveryTruck01Icon, ShoppingBag01Icon, Store01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { DishImage, EmptyState, Money, QtyStepper, TotalsTable } from "@/components/ui";
import { useCustomer } from "@/features/customer/CustomerProvider";
import { ClosedBanner, LoginPrompt, PageContainer } from "@/features/customer/pieces";
import { api, errorCode } from "@/lib/api";
import { money, nm } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";

type Pay = "cash" | "bkash" | "nagad";

export default function CartPage() {
  const c = useCustomer();
  const { t, te, lang } = useT();
  const toast = useToast();
  const router = useRouter();
  const [promoInput, setPromoInput] = useState(c.promoCode);
  const [note, setNote] = useState("");
  const [pay, setPay] = useState<Pay>("cash");
  const [trx, setTrx] = useState("");
  const [phone, setPhone] = useState<string | null>(null); // null = use the saved number
  const [placing, setPlacing] = useState(false);
  const [err, setErr] = useState("");
  const b = c.menu?.branch;

  if (c.count === 0) {
    return (
      <PageContainer>
        <EmptyState icon={ShoppingBag01Icon} title={t("cart_empty")} action={<Button component={Link} href="/menu" variant="contained">{t("browse_menu")}</Button>} />
      </PageContainer>
    );
  }

  const place = async () => {
    setErr("");
    setPlacing(true);
    try {
      const r = await api.post<{ public_id: string; order_no: number }>("/public/orders", {
        items: c.lines, mode: c.mode, place: c.place, note, lang, promo: c.promo?.ok ? c.promoCode : "", pay, trx,
        phone: phone ?? c.me?.phone ?? "",
      });
      c.rememberOrder(r.public_id);
      c.clearCart();
      toast(t("order_no", { n: r.order_no }));
      router.push(`/orders/${r.public_id}`);
    } catch (e) {
      setErr(te(errorCode(e)));
      if (errorCode(e) === "item_unavailable") c.reloadMenu();
    } finally {
      setPlacing(false);
    }
  };

  const promoMsg = c.promoCode && c.promo && !c.promo.ok ? te(c.promo.reason ?? "promo_invalid", { v: money(c.promo.min_order) }) : "";
  const payNumber = pay === "bkash" ? b?.bkash_number : pay === "nagad" ? b?.nagad_number : null;

  return (
    <PageContainer>
      <ClosedBanner />
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>{t("your_cart")}</Typography>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Card>
            <CardContent>
              <Stack divider={<Divider flexItem />} spacing={1.5}>
                {Object.entries(c.cart).map(([id, qty]) => {
                  const it = c.item(id);
                  if (!it) return null;
                  return (
                    <Stack key={id} direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                      <DishImage src={it.image_url} alt="" height={56} rounded={12} />
                      <Stack sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 700 }} noWrap>{nm(it, lang)}</Typography>
                        <Typography variant="body2" color="text.secondary">{money(it.price)}</Typography>
                      </Stack>
                      <QtyStepper qty={qty} onChange={(q) => c.setQty(id, q)} size="small" />
                      <Money value={it.price * qty} sx={{ minWidth: 64, textAlign: "right" }} />
                    </Stack>
                  );
                })}
              </Stack>
            </CardContent>
          </Card>

          <Card sx={{ mt: 2 }}>
            <CardContent>
              <ToggleButtonGroup exclusive fullWidth color="primary" value={c.mode} onChange={(_, v) => v && c.setMode(v)} sx={{ mb: 2 }}>
                <ToggleButton value="pickup" sx={{ gap: 1, fontWeight: 700 }}><Icon icon={Store01Icon} size={18} />{t("pickup")}</ToggleButton>
                <ToggleButton value="delivery" sx={{ gap: 1, fontWeight: 700 }}><Icon icon={DeliveryTruck01Icon} size={18} />{t("delivery")}</ToggleButton>
              </ToggleButtonGroup>
              {c.mode === "delivery" && (
                <TextField label={t("delivery_spot")} placeholder={t("delivery_spot_hint")} value={c.place} onChange={(e) => c.setPlace(e.target.value)} sx={{ mb: 2 }} />
              )}
              {c.me && (
                <TextField label={t("phone_optional")} helperText={t("phone_hint")} placeholder="01XXXXXXXXX" type="tel" sx={{ mb: 2 }}
                  value={phone ?? c.me.phone ?? ""} onChange={(e) => setPhone(e.target.value)} />
              )}
              <TextField label={`${t("note")} (${t("optional")})`} value={note} onChange={(e) => setNote(e.target.value)} multiline minRows={2} />
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 5 }}>
          <Card sx={{ position: { md: "sticky" }, top: { md: 96 } }}>
            <CardContent>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1}>
                  <TextField label={t("promo")} value={promoInput} onChange={(e) => setPromoInput(e.target.value.toUpperCase())} />
                  {c.promoCode ? (
                    <Button onClick={() => { c.setPromoCode(""); setPromoInput(""); }}>{t("remove")}</Button>
                  ) : (
                    <Button variant="outlined" onClick={() => c.setPromoCode(promoInput.trim())} disabled={!promoInput.trim()}>{t("apply")}</Button>
                  )}
                </Stack>
                {promoMsg && <Typography variant="body2" color="error">{promoMsg}</Typography>}

                <TotalsTable rows={[
                  [t("subtotal"), c.totals.sub],
                  ...(c.totals.disc ? [[`${t("discount")} (${c.promoCode})`, -c.totals.disc] as [string, number]] : []),
                  ...(c.totals.vat ? [[t("vat"), c.totals.vat] as [string, number]] : []),
                  [t("total"), c.totals.total, true],
                ]} />

                <Divider />
                <Typography sx={{ fontWeight: 800 }}>{t("payment")}</Typography>
                <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={pay} onChange={(_, v) => v && setPay(v)}>
                  <ToggleButton value="cash">{t("cash")}</ToggleButton>
                  {b?.bkash_number && <ToggleButton value="bkash">{t("bkash")}</ToggleButton>}
                  {b?.nagad_number && <ToggleButton value="nagad">{t("nagad")}</ToggleButton>}
                </ToggleButtonGroup>
                {payNumber && (
                  <>
                    <Alert severity="info" sx={{ borderRadius: 3 }}>{t("send_money_to", { amount: money(c.totals.total), number: payNumber })}</Alert>
                    <TextField label={t("trx_id")} value={trx} onChange={(e) => setTrx(e.target.value.toUpperCase())} />
                  </>
                )}

                {c.me ? (
                  <Button variant="contained" size="large" disabled={placing || b?.is_open === false} onClick={place}>
                    {t("place_order")} · {money(c.totals.total)}
                  </Button>
                ) : (
                  <LoginPrompt message={t("login_to_order")} />
                )}
                {err && <Typography color="error" role="alert">{err}</Typography>}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </PageContainer>
  );
}
