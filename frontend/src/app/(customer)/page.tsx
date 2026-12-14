"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft01Icon, ArrowRight01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { EmptyState, QtyStepper } from "@/components/ui";
import { useCustomer } from "@/features/customer/CustomerProvider";
import { DishDialog } from "@/features/customer/DishCard";
import { KnotDivider, PlateWithChopsticks } from "@/features/customer/ornaments";
import { ClosedBanner, useCartControls } from "@/features/customer/pieces";
import { money, nm } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { PublicItem } from "@/lib/types";
import { crimson } from "@/theme/customerTheme";

const serif = { fontFamily: "var(--font-serif), Georgia, serif", color: crimson.gold, fontWeight: 400 } as const;

export default function HomePage() {
  const { menu, menuError, reloadMenu } = useCustomer();
  const { t, lang } = useT();
  const cc = useCartControls();
  const [open, setOpen] = useState<PublicItem | null>(null);
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  const slides = useMemo(() => {
    if (!menu) return [];
    const avail = menu.items.filter((i) => i.available);
    const feat = avail.filter((i) => i.featured);
    const withPhoto = avail.filter((i) => i.image_url);
    return (feat.length ? feat : withPhoto.length ? withPhoto : avail).slice(0, 6);
  }, [menu]);

  useEffect(() => {
    if (slides.length < 2 || paused) return;
    const id = setInterval(() => setSlide((s) => (s + 1) % slides.length), 6000);
    return () => clearInterval(id);
  }, [slides.length, paused]);

  if (menuError) return <EmptyState title={t("error")} action={<Button variant="contained" onClick={reloadMenu}>{t("retry")}</Button>} />;
  if (!menu) return <HomeSkeleton />;

  const hero = slides.length ? slides[slide % slides.length] : null;
  const go = (d: number) => setSlide((s) => (s + d + slides.length) % slides.length);
  const offer = menu.offers[0];
  const special = lang === "bn" ? menu.branch.special_bn : lang === "zh" ? menu.branch.special_zh : menu.branch.special_en;
  const popular = [...menu.items].filter((i) => i.available).sort((a, b) => Number(b.best) - Number(a.best) || Number(b.featured) - Number(a.featured)).slice(0, 6);
  const heroCC = hero ? cc(hero) : null;

  return (
    <Box sx={{ pt: { xs: 2, md: 3 } }}>
      <ClosedBanner />

      {/* ---------- hero ---------- */}
      <Grid container spacing={{ xs: 3, md: 4 }} sx={{ alignItems: "flex-start" }}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Box sx={{ position: "relative", px: { xs: 4, sm: 6 }, pt: { md: 3 } }} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
            {hero && (
              <Box key={hero.id} sx={{ animation: "bs-fade-up .5s both", cursor: "pointer" }} onClick={() => setOpen(hero)}>
                <PlateWithChopsticks src={hero.image_url} alt={nm(hero, lang)} size={{ xs: 240, sm: 330, md: 380 }} />
              </Box>
            )}
            {slides.length > 1 && (
              <>
                <IconButton aria-label="Previous dish" onClick={() => go(-1)}
                  sx={{ position: "absolute", left: { xs: -8, sm: 0 }, top: "42%", color: "rgba(255,255,255,.6)", "&:hover": { color: "#fff", bgcolor: "transparent" } }}>
                  <Icon icon={ArrowLeft01Icon} size={40} stroke={2.4} />
                </IconButton>
                <IconButton aria-label="Next dish" onClick={() => go(1)}
                  sx={{ position: "absolute", right: { xs: -8, sm: 0 }, top: "42%", color: "rgba(255,255,255,.6)", "&:hover": { color: "#fff", bgcolor: "transparent" } }}>
                  <Icon icon={ArrowRight01Icon} size={40} stroke={2.4} />
                </IconButton>
              </>
            )}
            {hero && heroCC && (
              <Stack spacing={1} sx={{ alignItems: "center", mt: { xs: 4, md: 6 }, textAlign: "center" }}>
                <Typography sx={{ ...serif, fontSize: { xs: 22, md: 26 } }}>{nm(hero, lang)}</Typography>
                <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
                  <Typography sx={{ fontSize: 18, fontWeight: 700 }}>
                    {money(hero.price)}
                    {hero.old_price && <Box component="s" sx={{ ml: 1, opacity: 0.55, fontWeight: 400, fontSize: 14 }}>{money(hero.old_price)}</Box>}
                  </Typography>
                  {heroCC.canOrder && (heroCC.qty > 0
                    ? <QtyStepper qty={heroCC.qty} onChange={heroCC.setQty} size="small" />
                    : <Button variant="contained" size="small" onClick={() => heroCC.setQty(1)} startIcon={<Icon icon={PlusSignIcon} size={16} />}>{t("add_to_cart")}</Button>)}
                </Stack>
                <Stack direction="row" spacing={0.75} sx={{ pt: 1 }}>
                  {slides.map((s, i) => (
                    <Box key={s.id} component="button" aria-label={`Dish ${i + 1}`} onClick={() => setSlide(i)}
                      sx={{ border: 0, p: 0, cursor: "pointer", width: 8, height: 8, borderRadius: "50%", transition: "background .3s",
                        bgcolor: i === slide % slides.length ? crimson.gold : "rgba(255,255,255,.25)" }} />
                  ))}
                </Stack>
              </Stack>
            )}
          </Box>
        </Grid>

        <Grid size={{ xs: 12, md: 5 }}>
          <Typography component="h1" sx={{ ...serif, fontSize: { xs: 32, md: 38 }, lineHeight: 1.15 }}>{t("home_title")}</Typography>
          <Typography sx={{ mt: 2.5, color: crimson.text, fontSize: 14.5 }}>{special || t("home_p1")}</Typography>
          <Typography sx={{ mt: 2, color: crimson.text, fontSize: 14.5 }}>{t("home_p2")}</Typography>
          <KnotDivider my={3} />
          <Typography sx={{ ...serif, fontSize: { xs: 22, md: 25 }, lineHeight: 1.35 }}>{t("home_call")}</Typography>
          {menu.branch.phone && (
            <Typography component="a" href={`tel:${menu.branch.phone}`} sx={{ ...serif, display: "block", color: "#fff", fontSize: { xs: 30, md: 34 }, mt: 1.5 }}>
              {menu.branch.phone}
            </Typography>
          )}
          <KnotDivider my={3} />
        </Grid>
      </Grid>

      {/* ---------- three columns ---------- */}
      <Grid container spacing={{ xs: 4, md: 5 }} sx={{ mt: { xs: 2, md: 1 } }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Typography component="h2" sx={{ ...serif, fontSize: 26 }}>{t("home_col1_title")}</Typography>
          <Typography sx={{ mt: 1.5, fontSize: 14.5, minHeight: { md: 78 } }}>{t("home_col1_body")}</Typography>
          <Button component={Link} href="/menu" variant="contained" sx={{ mt: 2.5 }}>{t("view_menu")}</Button>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Typography component="h2" sx={{ ...serif, fontSize: 26 }}>{t("home_col2_title")}</Typography>
          <Typography sx={{ mt: 1.5, fontSize: 14.5, minHeight: { md: 78 } }}>{t("home_col2_body")}</Typography>
          <Button component={Link} href="/cart" variant="contained" sx={{ mt: 2.5 }}>{t("start_order")}</Button>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          {offer ? (
            <>
              <Typography component="h2" sx={{ fontFamily: "var(--font-caps)", color: crimson.gold, fontSize: 26, fontWeight: 500, letterSpacing: "0.02em" }}>
                {t("todays_offer")}
              </Typography>
              <Typography sx={{ mt: 1.5, fontSize: 14.5 }}>
                {offer.min_order > 0 ? t("min_order", { v: money(offer.min_order) }) : t("home_p1")}
              </Typography>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mt: 1.5 }}>
                <Box sx={{ fontSize: 12.5, fontWeight: 800, textTransform: "uppercase", lineHeight: 1.5 }}>
                  {t("with_code")}<br /><Box component="span" sx={{ color: crimson.gold, letterSpacing: "0.08em" }}>{offer.code}</Box>
                </Box>
                <Typography sx={{ fontSize: { xs: 44, md: 48 }, fontWeight: 300, color: "rgba(255,255,255,.88)", lineHeight: 1 }}>
                  {offer.kind === "percent" ? `${offer.value}%` : money(offer.value)} OFF
                </Typography>
              </Stack>
            </>
          ) : (
            <>
              <Typography component="h2" sx={{ fontFamily: "var(--font-caps)", color: crimson.gold, fontSize: 26, fontWeight: 500 }}>{t("opening_hours")}</Typography>
              <Typography sx={{ mt: 1.5, fontSize: 14.5 }}>{menu.branch.is_open ? t("open_now") : t("closed_now")}</Typography>
              <Button component={Link} href="/help" variant="outlined" sx={{ mt: 2.5 }}>{t("contact")}</Button>
            </>
          )}
        </Grid>
      </Grid>

      {/* ---------- popular picks ---------- */}
      {popular.length > 0 && (
        <>
          <KnotDivider my={5} />
          <Typography component="h2" sx={{ fontFamily: "var(--font-caps)", color: crimson.gold, fontSize: 24, fontWeight: 500, mb: 2 }}>{t("popular")}</Typography>
          <Grid container spacing={2}>
            {popular.map((i) => {
              const c = cc(i);
              return (
                <Grid key={i.id} size={{ xs: 12, sm: 6, md: 4 }}>
                  <Stack direction="row" spacing={1.5} onClick={() => setOpen(i)}
                    sx={{ alignItems: "center", p: 1.25, cursor: "pointer", borderRadius: 1.5, bgcolor: crimson.panel, border: "1px solid rgba(230,180,94,.12)",
                      transition: "border-color .2s", "&:hover": { borderColor: "rgba(230,180,94,.45)" } }}>
                    <Box sx={{ width: 64, flexShrink: 0 }}><PlateWithChopsticks src={i.image_url} alt="" size={64} /></Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ ...serif, fontSize: 18 }}>{nm(i, lang)}</Typography>
                      <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{money(i.price)}</Typography>
                    </Box>
                    {c.canOrder && (c.qty > 0 ? <QtyStepper qty={c.qty} onChange={c.setQty} size="small" /> : (
                      <IconButton aria-label={`${t("add")} ${nm(i, lang)}`} onClick={(e) => { e.stopPropagation(); c.setQty(1); }}
                        sx={{ bgcolor: crimson.red, color: "#fff", borderRadius: 1, "&:hover": { bgcolor: crimson.redHover } }}>
                        <Icon icon={PlusSignIcon} size={18} stroke={2.4} />
                      </IconButton>
                    ))}
                  </Stack>
                </Grid>
              );
            })}
          </Grid>
        </>
      )}

      <DishDialog item={open} cc={open ? cc(open) : null} onClose={() => setOpen(null)} />
    </Box>
  );
}

function HomeSkeleton() {
  return (
    <Grid container spacing={4} sx={{ pt: 4 }}>
      <Grid size={{ xs: 12, md: 7 }}><Skeleton variant="circular" width={340} height={340} sx={{ mx: "auto", bgcolor: "rgba(255,255,255,.06)" }} /></Grid>
      <Grid size={{ xs: 12, md: 5 }}>
        {[80, 60, 60, 40].map((h, i) => <Skeleton key={i} height={h} sx={{ bgcolor: "rgba(255,255,255,.06)" }} />)}
      </Grid>
    </Grid>
  );
}
