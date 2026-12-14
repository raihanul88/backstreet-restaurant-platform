"use client";

import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { ThemeProvider } from "@mui/material/styles";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  DashboardSquare01Icon, Home01Icon, ShoppingBag01Icon, ShoppingCart01Icon, Tag01Icon, UserIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import Icon from "@/components/Icon";
import { LanguageMenu } from "@/components/ui";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { DictKey } from "@/lib/i18n/dictionary";
import customerTheme, { crimson } from "@/theme/customerTheme";
import { useCustomer } from "./CustomerProvider";
import DragonBackdrop from "./DragonBackdrop";
import { crimsonBackground } from "./ornaments";
import WelcomePopup from "./WelcomePopup";

const NAV: { href: string; label: DictKey }[] = [
  { href: "/", label: "home" },
  { href: "/menu", label: "menu" },
  { href: "/offers", label: "offers" },
  { href: "/help", label: "contact" },
];

const TABS: { href: string; label: DictKey; icon: IconSvgElement }[] = [
  { href: "/", label: "home", icon: Home01Icon },
  { href: "/menu", label: "menu", icon: DashboardSquare01Icon },
  { href: "/offers", label: "offers", icon: Tag01Icon },
  { href: "/profile", label: "profile", icon: UserIcon },
];

/** Max content width, matching the classic centred restaurant layout. */
export const SITE_WIDTH = 1000;

/** Gold version of the Backstreet Rest seal for the dark crimson site. */
export function Wordmark({ size = 76 }: { size?: number | { xs: number; md: number } }) {
  return (
    <Box component={Link} href="/" aria-label="Backstreet Rest — home"
      sx={{ display: "block", position: "relative", flexShrink: 0, width: size, height: size, transition: "transform .2s", "&:hover": { transform: "scale(1.04)" } }}>
      <Image src="/img/logo-gold.png" alt="Backstreet Rest 后街小憩" fill sizes="(max-width: 900px) 60px, 90px" priority style={{ objectFit: "contain" }} />
    </Box>
  );
}

export default function CustomerShell({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider theme={customerTheme}>
      <ShellInner>{children}</ShellInner>
    </ThemeProvider>
  );
}

function ShellInner({ children }: { children: React.ReactNode }) {
  const { t } = useT();
  const path = usePathname();
  const { count, me, menu } = useCustomer();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const phone = menu?.branch.phone;

  return (
    <Box sx={{ minHeight: "100dvh", display: "flex", flexDirection: "column", color: crimson.text, pb: { xs: "84px", md: 0 }, isolation: "isolate", ...crimsonBackground }}>
      {/* Background artwork. Remove `src` to switch back to the drawn dragons. */}
      <DragonBackdrop src="/img/bg-temple.webp" />
      {/* ---------- header ---------- */}
      <Box component="header" sx={{ position: "relative", zIndex: 1, width: "100%", maxWidth: SITE_WIDTH, mx: "auto", px: { xs: 2, md: 0 }, pt: { xs: 2, md: 2.5 } }}>
        <Stack direction="row" sx={{ alignItems: "center", gap: { xs: 1, md: 5 }, pb: { xs: 1.25, md: 1.5 }, borderBottom: `1px solid ${crimson.line}` }}>
          <Wordmark size={{ xs: 58, md: 84 }} />
          <Stack component="nav" direction="row" spacing={4} sx={{ display: { xs: "none", md: "flex" } }}>
            {NAV.map((n) => (
              <Typography key={n.href} component={Link} href={n.href}
                sx={{ textTransform: "uppercase", fontSize: 15, fontWeight: 500, letterSpacing: "0.02em", color: active(n.href) ? crimson.gold : crimson.text,
                  transition: "color .2s", "&:hover": { color: crimson.goldSoft } }}>
                {t(n.label)}
              </Typography>
            ))}
          </Stack>
          <Box sx={{ flex: 1 }} />
          <Stack direction="row" sx={{ alignItems: "center", gap: 0.5 }}>
            <Typography sx={{ display: { xs: "none", lg: "block" }, fontSize: 15, fontWeight: 600, textTransform: "uppercase", mr: 1.5, whiteSpace: "nowrap" }}>
              DIU, Dhaka{phone && <Box component="span" sx={{ mx: 1, opacity: 0.8 }}>|</Box>}
              {phone && <Box component="a" href={`tel:${phone}`} sx={{ color: crimson.gold, "&:hover": { textDecoration: "underline" } }}>{phone}</Box>}
            </Typography>
            <LanguageMenu compact />
            <Tooltip title={t("cart")}>
              <IconButton component={Link} href="/cart" aria-label={t("cart")} sx={{ color: crimson.text }}>
                <Badge badgeContent={count} color="secondary"><Icon icon={ShoppingCart01Icon} size={22} /></Badge>
              </IconButton>
            </Tooltip>
            <Tooltip title={me ? me.name : t("login")}>
              <IconButton component={Link} href={me ? "/profile" : `/login?next=${encodeURIComponent(path)}`} aria-label={me ? t("profile") : t("login")}
                sx={{ display: { xs: "none", md: "inline-flex" }, color: me ? crimson.gold : crimson.text }}>
                <Icon icon={UserIcon} size={22} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Box>

      {/* ---------- page ---------- */}
      <Box component="main" sx={{ position: "relative", zIndex: 1, flex: 1, width: "100%", maxWidth: SITE_WIDTH, mx: "auto", px: { xs: 2, md: 0 } }}>{children}</Box>

      {/* ---------- footer ---------- */}
      <Box component="footer" sx={{ position: "relative", zIndex: 1, width: "100%", maxWidth: SITE_WIDTH, mx: "auto", px: { xs: 2, md: 0 }, mt: 6, mb: 4 }}>
        <Stack direction="row" spacing={2.5} sx={{ borderTop: `1px solid ${crimson.line}`, pt: 3, color: crimson.muted, fontSize: 12.5, lineHeight: 1.9, alignItems: "center" }}>
          <Wordmark size={64} />
          <Box>
          <div>Backstreet Rest | 后街小憩 | {menu?.branch.address ?? "Rongdhonu Food Court, Daffodil International University"}</div>
          <Stack direction="row" spacing={1} divider={<span>|</span>} sx={{ flexWrap: "wrap" }} useFlexGap>
            <Box component={Link} href="/help" sx={{ textDecoration: "underline" }}>{t("help")}</Box>
            <Box component={Link} href="/orders" sx={{ textDecoration: "underline" }}>{t("my_orders")}</Box>
            {menu?.branch.facebook_url && <Box component="a" href={menu.branch.facebook_url} target="_blank" rel="noopener" sx={{ textDecoration: "underline" }}>Facebook</Box>}
            <Box component={Link} href="/staff" sx={{ textDecoration: "underline" }}>Staff</Box>
          </Stack>
          <div>© {new Date().getFullYear()} Backstreet Rest. All rights reserved.</div>
          </Box>
        </Stack>
      </Box>

      {/* ---------- phone bottom navigation ---------- */}
      <Box sx={{ display: { xs: "block", md: "none" }, position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 1200,
        bgcolor: "rgba(30,3,4,.96)", borderTop: `1px solid ${crimson.line}`, backdropFilter: "blur(8px)" }}>
        <Stack direction="row" sx={{ justifyContent: "space-around", alignItems: "center", height: 68 }}>
          {TABS.slice(0, 2).map((n) => <TabLink key={n.href} {...n} label={t(n.label)} active={active(n.href)} />)}
          <Box component={Link} href="/cart" aria-label={t("cart")}
            sx={{ mt: -3.5, width: 62, height: 62, borderRadius: "50%", bgcolor: crimson.red, color: "#fff", display: "grid", placeItems: "center",
              border: `3px solid ${crimson.gold}`, boxShadow: "0 8px 20px rgba(0,0,0,.5)" }}>
            <Badge badgeContent={count} color="secondary" overlap="circular"><Icon icon={ShoppingBag01Icon} size={24} /></Badge>
          </Box>
          {TABS.slice(2).map((n) => <TabLink key={n.href} {...n} label={t(n.label)} active={active(n.href)} />)}
        </Stack>
      </Box>

      <WelcomePopup />
    </Box>
  );
}

function TabLink({ href, label, icon, active }: { href: string; label: string; icon: IconSvgElement; active: boolean }) {
  return (
    <Stack component={Link} href={href} spacing={0.25} sx={{ alignItems: "center", minWidth: 56, color: active ? crimson.gold : crimson.muted }}>
      <Icon icon={icon} size={22} stroke={active ? 2.1 : 1.6} />
      <Typography sx={{ fontSize: 11, fontWeight: active ? 700 : 500 }}>{label}</Typography>
    </Stack>
  );
}
