"use client";

import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import { Cancel01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { DishImage, Money, QtyStepper } from "@/components/ui";
import { desc, nm, pctOff } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { PublicItem } from "@/lib/types";

export type CartControls = { qty: number; setQty: (q: number) => void; canOrder: boolean };

export function DishBadge({ item }: { item: PublicItem }) {
  const { t } = useT();
  const off = pctOff(item.price, item.old_price);
  const badge = !item.available ? { label: t("sold_out"), color: "default" as const }
    : item.deal ? { label: t("deal"), color: "secondary" as const }
    : item.best ? { label: t("best"), color: "primary" as const }
    : item.new ? { label: t("new"), color: "success" as const } : null;
  return (
    <Stack direction="row" spacing={0.5} sx={{ position: "absolute", top: 10, left: 10, zIndex: 1 }}>
      {badge && <Chip size="small" color={badge.color} label={badge.label} sx={{ height: 22, fontSize: 11 }} />}
      {off > 0 && item.available && <Chip size="small" color="error" label={`−${off}%`} sx={{ height: 22, fontSize: 11 }} />}
    </Stack>
  );
}

function AddControl({ item, cc }: { item: PublicItem; cc: CartControls }) {
  const { t, lang } = useT();
  if (!item.available || !cc.canOrder) return null;
  return cc.qty > 0 ? (
    <QtyStepper qty={cc.qty} onChange={cc.setQty} size="small" />
  ) : (
    <IconButton aria-label={`${t("add")} ${nm(item, lang)}`} onClick={(e) => { e.stopPropagation(); cc.setQty(1); }}
      sx={{ bgcolor: "primary.main", color: "primary.contrastText", borderRadius: 999, width: 36, height: 36, "&:hover": { bgcolor: "primary.dark" } }}>
      <Icon icon={PlusSignIcon} size={18} stroke={2.6} />
    </IconButton>
  );
}

/** Vertical card used on the home page grids. */
export function DishCard({ item, cc, onOpen, index = 0 }: { item: PublicItem; cc: CartControls; onOpen: () => void; index?: number }) {
  const { lang } = useT();
  return (
    <Card sx={{ position: "relative", height: "100%", opacity: item.available ? 1 : 0.6, animation: `bs-fade-up .45s ${Math.min(index, 8) * 50}ms both`,
      transition: "transform .2s, box-shadow .2s", "&:hover": { transform: "translateY(-3px)", boxShadow: 4 } }}>
      <DishBadge item={item} />
      <CardActionArea component="div" onClick={onOpen} sx={{ p: 1.25, height: "100%", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
        <DishImage src={item.image_url} alt={nm(item, lang)} height={130} />
        <Typography sx={{ fontWeight: 800, mt: 1.25, lineHeight: 1.25 }}>{nm(item, lang)}</Typography>
        {desc(item, lang) && (
          <Typography variant="caption" color="text.secondary" sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {desc(item, lang)}
          </Typography>
        )}
        <Box sx={{ flex: 1 }} />
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mt: 1 }}>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: "baseline" }}>
            <Money value={item.price} color="primary" />
            {item.old_price && <Money value={item.old_price} strike variant="caption" />}
          </Stack>
          <AddControl item={item} cc={cc} />
        </Stack>
      </CardActionArea>
    </Card>
  );
}

/** Horizontal row used on the full menu page. */
export function DishRow({ item, cc, onOpen }: { item: PublicItem; cc: CartControls; onOpen: () => void }) {
  const { lang } = useT();
  return (
    <Card sx={{ position: "relative", opacity: item.available ? 1 : 0.6 }}>
      <CardActionArea component="div" onClick={onOpen} sx={{ p: 1.25 }}>
        <Stack direction="row" spacing={1.5}>
          <Box sx={{ width: 104, position: "relative" }}>
            <DishImage src={item.image_url} alt={nm(item, lang)} height={96} rounded={14} />
          </Box>
          <Stack sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 800 }}>{nm(item, lang)}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
              {desc(item, lang)}
            </Typography>
            <Box sx={{ flex: 1 }} />
            <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mt: 0.5 }}>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: "baseline" }}>
                <Money value={item.price} color="primary" />
                {item.old_price && <Money value={item.old_price} strike variant="caption" />}
              </Stack>
              <AddControl item={item} cc={cc} />
            </Stack>
          </Stack>
        </Stack>
      </CardActionArea>
      <Box sx={{ position: "absolute", top: 0, left: 0 }}><DishBadge item={item} /></Box>
    </Card>
  );
}

export function DishDialog({ item, cc, onClose }: { item: PublicItem | null; cc: CartControls | null; onClose: () => void }) {
  const { t, lang } = useT();
  return (
    <Dialog open={!!item} onClose={onClose} fullWidth maxWidth="xs">
      {item && cc && (
        <>
          <Box sx={{ position: "relative" }}>
            <DishImage src={item.image_url} alt={nm(item, lang)} height={240} rounded={0} />
            <IconButton aria-label={t("close")} onClick={onClose} sx={{ position: "absolute", top: 10, right: 10, bgcolor: "background.paper", "&:hover": { bgcolor: "background.paper" } }}>
              <Icon icon={Cancel01Icon} size={18} />
            </IconButton>
            <DishBadge item={item} />
          </Box>
          <DialogContent>
            <Typography variant="h5" component="h2">{nm(item, lang)}</Typography>
            {desc(item, lang) && <Typography color="text.secondary" sx={{ mt: 0.5 }}>{desc(item, lang)}</Typography>}
            <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mt: 3 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: "baseline" }}>
                <Money value={item.price} variant="h5" color="primary" />
                {item.old_price && <Money value={item.old_price} strike />}
              </Stack>
              {item.available && cc.canOrder && (cc.qty > 0
                ? <QtyStepper qty={cc.qty} onChange={cc.setQty} />
                : <Button variant="contained" size="large" onClick={() => cc.setQty(1)}>{t("add_to_cart")}</Button>)}
              {!item.available && <Chip label={t("sold_out")} />}
            </Stack>
          </DialogContent>
        </>
      )}
    </Dialog>
  );
}
