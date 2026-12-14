"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { FireIcon, PlusSignIcon, Search01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { EmptyState, QtyStepper } from "@/components/ui";
import { useCustomer } from "@/features/customer/CustomerProvider";
import { DishDialog, type CartControls } from "@/features/customer/DishCard";
import { KnotDivider } from "@/features/customer/ornaments";
import { ClosedBanner, useCartControls } from "@/features/customer/pieces";
import { desc, money, nm } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { PublicItem } from "@/lib/types";
import { crimson } from "@/theme/customerTheme";

const serif = { fontFamily: "var(--font-serif), Georgia, serif", color: crimson.gold, fontWeight: 400 } as const;
const caps = { fontFamily: "var(--font-caps), Georgia, serif", color: crimson.gold, fontWeight: 500, letterSpacing: "0.02em" } as const;

type Section = { id: string; title: string; items: { code: number; item: PublicItem }[] };

export default function MenuPage() {
  return (
    <Suspense>
      <MenuView />
    </Suspense>
  );
}

function MenuView() {
  const params = useSearchParams();
  const { menu, count, totals } = useCustomer();
  const { t, lang } = useT();
  const cc = useCartControls();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [open, setOpen] = useState<PublicItem | null>(null);
  const focusCat = params.get("cat");

  const sections = useMemo<Section[]>(() => {
    if (!menu) return [];
    const needle = q.trim().toLowerCase();
    const match = (i: PublicItem) => !needle || [i.name_en, i.name_bn, i.name_zh, desc(i, lang)].some((s) => s?.toLowerCase().includes(needle));
    const list = menu.categories.map((c, ci) => ({
      id: c.id,
      title: nm(c, lang),
      items: menu.items.filter((i) => i.category_id === c.id).map((item, ii) => ({ code: (ci + 1) * 100 + ii + 1, item })).filter((x) => match(x.item)),
    }));
    const other = menu.items.filter((i) => !i.category_id).map((item, ii) => ({ code: 900 + ii + 1, item })).filter((x) => match(x.item));
    if (other.length) list.push({ id: "other", title: "More", items: other });
    const filled = list.filter((s) => s.items.length);
    // A category opened from the home page comes first.
    return focusCat ? [...filled.filter((s) => s.id === focusCat), ...filled.filter((s) => s.id !== focusCat)] : filled;
  }, [menu, q, lang, focusCat]);

  // Most categories go in the main column; the last two (drinks) in the sidebar. All in one column on phones.
  const splitAt = sections.length <= 1 ? sections.length : Math.max(Math.ceil(sections.length * 0.6), sections.length - 2);
  const main = sections.slice(0, splitAt);
  const side = sections.slice(splitAt);

  return (
    <Box sx={{ pt: { xs: 2, md: 3 } }}>
      <ClosedBanner />
      <Grid container spacing={{ xs: 3, md: 5 }}>
        {/* ---------- main column ---------- */}
        <Grid size={{ xs: 12, md: 8 }}>
          <Typography component="h1" sx={{ ...serif, fontSize: { xs: 28, md: 34 }, lineHeight: 1.2 }}>{t("menu_title")}</Typography>
          <Typography sx={{ mt: 2, fontSize: 14.5 }}>{t("menu_intro")}</Typography>
          <TextField value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search_meal")} sx={{ mt: 2.5, maxWidth: 420 }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Icon icon={Search01Icon} size={18} /></InputAdornment> } }} />
          {sections.length > 1 && (
            <Stack direction="row" useFlexGap spacing={1} sx={{ mt: 2, flexWrap: "wrap" }}>
              {sections.map((s) => (
                <Chip key={s.id} label={s.title} size="small" onClick={() => jumpTo(s.id)}
                  sx={{ bgcolor: "rgba(0,0,0,.25)", color: crimson.goldSoft, border: "1px solid rgba(230,180,94,.25)", "&:hover": { bgcolor: "rgba(230,180,94,.15)" } }} />
              ))}
            </Stack>
          )}

          {!menu ? (
            <Stack spacing={1} sx={{ mt: 4 }}>{[...Array(8)].map((_, i) => <Skeleton key={i} height={34} sx={{ bgcolor: "rgba(255,255,255,.06)" }} />)}</Stack>
          ) : sections.length === 0 ? (
            <EmptyState icon={Search01Icon} title={t("no_results")} />
          ) : (
            main.map((s) => (
              <Box key={s.id} id={`cat-${s.id}`} component="section" sx={{ scrollMarginTop: 16 }}>
                <KnotDivider my={4} />
                <MenuSection section={s} cc={cc} onOpen={setOpen} />
              </Box>
            ))
          )}
          {/* On phones the sidebar categories continue here. */}
          <Box sx={{ display: { md: "none" } }}>
            {side.map((s) => (
              <Box key={s.id} id={`cat-${s.id}-m`} component="section" sx={{ scrollMarginTop: 16 }}>
                <KnotDivider my={4} />
                <MenuSection section={s} cc={cc} onOpen={setOpen} />
              </Box>
            ))}
          </Box>
        </Grid>

        {/* ---------- sidebar ---------- */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Box sx={{ bgcolor: "rgba(15,1,2,.55)", border: "1px solid rgba(230,180,94,.08)", px: 2.5, py: 3, position: { md: "sticky" }, top: { md: 16 } }}>
            {count > 0 && (
              <>
                <Typography sx={{ ...caps, fontSize: 22 }}>{t("your_order")}</Typography>
                <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mt: 1 }}>
                  <Typography sx={{ fontSize: 14.5 }}>{count} × · {t("total")}</Typography>
                  <Typography sx={{ fontWeight: 800, fontSize: 18 }}>{money(totals.total)}</Typography>
                </Stack>
                <Button component={Link} href="/cart" variant="contained" fullWidth sx={{ mt: 2 }}>{t("checkout")}</Button>
                <KnotDivider my={3} />
              </>
            )}
            <Typography sx={{ ...caps, fontSize: 22 }}>{t("side_fresh_title")}</Typography>
            <Typography sx={{ mt: 1.5, fontSize: 14 }}>{t("side_fresh_body")}</Typography>
            <KnotDivider my={3} />
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Typography sx={{ ...serif, fontSize: 26 }}>{t("side_spicy_title")}</Typography>
              <Box sx={{ color: "#E5483A", display: "flex" }}><Icon icon={FireIcon} size={22} /></Box>
            </Stack>
            <Typography sx={{ mt: 1.5, fontSize: 14 }}>{t("side_spicy_body")}</Typography>
            <Box sx={{ display: { xs: "none", md: "block" } }}>
              {side.map((s) => (
                <Box key={s.id} id={`cat-${s.id}`} component="section" sx={{ scrollMarginTop: 16 }}>
                  <KnotDivider my={3} />
                  <MenuSection section={s} cc={cc} onOpen={setOpen} compact />
                </Box>
              ))}
            </Box>
          </Box>
        </Grid>
      </Grid>
      <DishDialog item={open} cc={open ? cc(open) : null} onClose={() => setOpen(null)} />
    </Box>
  );
}

/** Scroll to a category; sidebar categories have a separate copy in the phone layout. */
function jumpTo(id: string) {
  const desktop = document.getElementById(`cat-${id}`);
  const el = desktop && desktop.offsetParent !== null ? desktop : document.getElementById(`cat-${id}-m`) ?? desktop;
  el?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function MenuSection({ section, cc, onOpen, compact }: { section: Section; cc: (i: PublicItem) => CartControls; onOpen: (i: PublicItem) => void; compact?: boolean }) {
  return (
    <>
      <Typography component="h2" sx={{ ...caps, fontSize: compact ? 22 : 24, textTransform: "uppercase", mb: 1.5 }}>{section.title}</Typography>
      <Stack spacing={compact ? 1 : 0.5}>
        {section.items.map(({ code, item }) => <MenuRow key={item.id} code={code} item={item} cc={cc(item)} onOpen={() => onOpen(item)} compact={compact} />)}
      </Stack>
    </>
  );
}

function MenuRow({ code, item, cc, onOpen, compact }: { code: number; item: PublicItem; cc: CartControls; onOpen: () => void; compact?: boolean }) {
  const { t, lang } = useT();
  const d = desc(item, lang);
  return (
    <Stack direction="row" spacing={compact ? 1.5 : 2.5} onClick={onOpen}
      sx={{ alignItems: "flex-start", py: 0.6, px: 1, mx: -1, borderRadius: 1, cursor: "pointer", opacity: item.available ? 1 : 0.5, transition: "background .15s",
        "&:hover": { bgcolor: "rgba(230,180,94,.06)" } }}>
      <Typography sx={{ width: 32, flexShrink: 0, fontSize: 14, color: crimson.muted, pt: "2px" }}>{code}</Typography>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 14.5, lineHeight: 1.45 }}>
          {nm(item, lang)}
          {!item.available && <Box component="span" sx={{ ml: 1, fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: crimson.gold }}>{t("sold_out")}</Box>}
          {item.available && (item.deal || (item.old_price ?? 0) > item.price) && (
            <Box component="span" sx={{ ml: 1, fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: crimson.gold }}>{t("deal")}</Box>
          )}
        </Typography>
        {d && !compact && <Typography sx={{ fontStyle: "italic", fontSize: 13.5, color: crimson.muted, lineHeight: 1.45, mt: 0.25 }}>{d}</Typography>}
      </Box>
      <Typography sx={{ fontSize: 14.5, whiteSpace: "nowrap", pt: "1px", textAlign: "right", minWidth: 56 }}>
        {item.old_price && !compact && <Box component="s" sx={{ mr: 1, opacity: 0.5, fontSize: 12.5 }}>{money(item.old_price)}</Box>}
        {money(item.price)}
      </Typography>
      <Box sx={{ width: compact ? 32 : 96, display: "flex", justifyContent: "flex-end", flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
        {item.available && cc.canOrder && (cc.qty > 0 && !compact ? (
          <QtyStepper qty={cc.qty} onChange={cc.setQty} size="small" />
        ) : (
          <IconButton size="small" aria-label={`${t("add")} ${nm(item, lang)}`} onClick={() => cc.setQty(cc.qty + 1)}
            sx={{ bgcolor: cc.qty ? crimson.gold : crimson.red, color: cc.qty ? crimson.bgDeep : "#fff", borderRadius: 1, width: 28, height: 28, fontSize: 12, fontWeight: 800,
              "&:hover": { bgcolor: cc.qty ? crimson.goldSoft : crimson.redHover } }}>
            {cc.qty ? cc.qty : <Icon icon={PlusSignIcon} size={16} stroke={2.6} />}
          </IconButton>
        ))}
      </Box>
    </Stack>
  );
}
