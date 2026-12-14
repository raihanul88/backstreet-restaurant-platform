"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip, { type ChipProps } from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useColorScheme } from "@mui/material/styles";
import { useState } from "react";
import {
  Globe02Icon, MinusSignIcon, Moon02Icon, PlusSignIcon, RiceBowl01Icon, Sun03Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import Icon from "./Icon";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { Lang, OrderStatus } from "@/lib/types";
import { money } from "@/lib/format";

export function Money({ value, strike, ...rest }: { value: number | null | undefined; strike?: boolean } & React.ComponentProps<typeof Typography>) {
  return (
    <Typography component="span" {...rest} sx={[{ fontWeight: 800 }, strike ? { textDecoration: "line-through", opacity: 0.55, fontWeight: 500 } : {}, ...(Array.isArray(rest.sx) ? rest.sx : [rest.sx])]}>
      {money(value)}
    </Typography>
  );
}

const STATUS_COLOR: Record<OrderStatus, ChipProps["color"]> = {
  pending: "warning", new: "info", preparing: "warning", ready: "success", out_for_delivery: "secondary",
  delivered: "success", served: "default", paid: "default", cancelled: "error",
};

export function StatusChip({ status, size = "small" }: { status: OrderStatus; size?: ChipProps["size"] }) {
  const { t } = useT();
  return <Chip size={size} color={STATUS_COLOR[status]} label={t(`st_${status}`)} variant={status === "paid" || status === "served" ? "outlined" : "filled"} />;
}

export function QtyStepper({ qty, onChange, max = 20, size = "medium" }: { qty: number; onChange: (q: number) => void; max?: number; size?: "small" | "medium" }) {
  const s = size === "small" ? 28 : 34;
  return (
    <Stack direction="row" sx={{ alignItems: "center", bgcolor: "primary.main", color: "primary.contrastText", borderRadius: 999, p: 0.25 }} onClick={(e) => e.stopPropagation()}>
      <IconButton aria-label="remove one" size="small" onClick={() => onChange(qty - 1)} sx={{ color: "inherit", width: s, height: s, borderRadius: 999 }}>
        <Icon icon={MinusSignIcon} size={16} stroke={2.4} />
      </IconButton>
      <Typography key={qty} sx={{ fontWeight: 800, minWidth: 22, textAlign: "center", animation: "bs-pop .25s" }}>{qty}</Typography>
      <IconButton aria-label="add one" size="small" disabled={qty >= max} onClick={() => onChange(qty + 1)} sx={{ color: "inherit", width: s, height: s, borderRadius: 999 }}>
        <Icon icon={PlusSignIcon} size={16} stroke={2.4} />
      </IconButton>
    </Stack>
  );
}

export function EmptyState({ icon = RiceBowl01Icon, title, body, action }: { icon?: IconSvgElement; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 8, px: 2, color: "text.secondary" }}>
      <Box sx={{ width: 84, height: 84, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: "action.hover", color: "primary.main" }}>
        <Icon icon={icon} size={40} stroke={1.4} />
      </Box>
      <Typography variant="h6" color="text.primary">{title}</Typography>
      {body && <Typography variant="body2" sx={{ maxWidth: 360 }}>{body}</Typography>}
      {action}
    </Stack>
  );
}

export function DishImage({ src, alt, height = 140, rounded = 16 }: { src: string | null; alt: string; height?: number | string; rounded?: number }) {
  return (
    <Box sx={{ height, borderRadius: `${rounded}px`, overflow: "hidden", bgcolor: "action.hover", display: "grid", placeItems: "center", color: "text.disabled", flexShrink: 0 }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- images come from the API's upload store
        <img src={src} alt={alt} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        <Icon icon={RiceBowl01Icon} size={40} stroke={1.3} />
      )}
    </Box>
  );
}

const LANGS: { code: Lang; label: string }[] = [
  { code: "en", label: "English" },
  { code: "bn", label: "বাংলা" },
  { code: "zh", label: "中文" },
];

export function LanguageMenu({ compact }: { compact?: boolean }) {
  const { lang, setLang, t } = useT();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      {compact ? (
        <Tooltip title={t("language")}>
          <IconButton aria-label={t("language")} onClick={(e) => setAnchor(e.currentTarget)}>
            <Icon icon={Globe02Icon} />
          </IconButton>
        </Tooltip>
      ) : (
        <Button color="inherit" startIcon={<Icon icon={Globe02Icon} size={18} />} onClick={(e) => setAnchor(e.currentTarget)}>
          {LANGS.find((l) => l.code === lang)?.label}
        </Button>
      )}
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {LANGS.map((l) => (
          <MenuItem key={l.code} selected={l.code === lang} onClick={() => { setLang(l.code); setAnchor(null); }}>
            {l.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

export function ColorModeToggle() {
  const { mode, systemMode, setMode } = useColorScheme();
  const { t } = useT();
  const resolved = mode === "system" ? systemMode : mode;
  if (!resolved) return <IconButton disabled sx={{ width: 40, height: 40 }} />;
  return (
    <Tooltip title={t("dark_mode")}>
      <IconButton aria-label={t("dark_mode")} onClick={() => setMode(resolved === "dark" ? "light" : "dark")}>
        <Icon icon={resolved === "dark" ? Sun03Icon : Moon02Icon} />
      </IconButton>
    </Tooltip>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 1.5, mt: 4 }}>
      <Typography variant="h5" component="h2">{title}</Typography>
      {action}
    </Stack>
  );
}

export function TotalsTable({ rows }: { rows: [string, number, boolean?][] }) {
  return (
    <Stack spacing={0.75}>
      {rows.map(([label, value, strong]) => (
        <Stack key={label} direction="row" sx={{ justifyContent: "space-between" }}>
          <Typography variant={strong ? "subtitle1" : "body2"} color={strong ? "text.primary" : "text.secondary"} sx={{ fontWeight: strong ? 800 : 500 }}>{label}</Typography>
          <Typography variant={strong ? "subtitle1" : "body2"} sx={{ fontWeight: strong ? 800 : 600 }}>{money(value)}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}
