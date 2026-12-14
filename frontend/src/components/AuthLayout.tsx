"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import Icon from "./Icon";
import { ColorModeToggle, LanguageMenu } from "./ui";

/**
 * Split-screen layout for login pages: brand panel on the left (desktop only),
 * form on the right. On phones the brand panel collapses to the logo.
 */
export default function AuthLayout({ hero, perks, back, children }: {
  hero: string;
  perks?: string[];
  back?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <Box sx={{ minHeight: "100dvh", display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(380px, 5fr) 6fr" }, bgcolor: "background.default" }}>
      {/* Brand panel */}
      <Box sx={{ display: { xs: "none", md: "flex" }, position: "relative", overflow: "hidden", color: "#fff", p: 6, flexDirection: "column",
        background: "radial-gradient(120% 90% at 0% 0%, #5A1A17 0%, #2A0D0A 45%, #120605 100%)" }}>
        <Box aria-hidden sx={{ position: "absolute", width: 520, height: 520, borderRadius: "50%", right: -200, bottom: -180,
          background: "radial-gradient(circle, rgba(201,154,46,.35), transparent 65%)" }} />
        <Box aria-hidden sx={{ position: "absolute", width: 300, height: 300, borderRadius: "50%", left: -120, top: "40%", border: "1px solid rgba(255,255,255,.08)" }} />
        <Stack component={Link} href="/" direction="row" spacing={1.5} sx={{ alignItems: "center", zIndex: 1 }}>
          <Image src="/img/logo-gold.png" alt="" width={64} height={64} priority />
          <Box>
            <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 22, lineHeight: 1.1 }}>Backstreet Rest</Typography>
            <Typography sx={{ opacity: 0.7, fontSize: 13 }}>后街小憩 · Rongdhonu Food Court</Typography>
          </Box>
        </Stack>
        <Box sx={{ flex: 1 }} />
        <Typography variant="h2" sx={{ fontSize: { md: 40, lg: 52 }, lineHeight: 1.05, maxWidth: 460, zIndex: 1, animation: "bs-fade-up .6s both" }}>{hero}</Typography>
        {perks && (
          <Stack spacing={1.5} sx={{ mt: 4, zIndex: 1 }}>
            {perks.map((p, i) => (
              <Stack key={p} direction="row" spacing={1.5} sx={{ alignItems: "center", animation: `bs-fade-up .5s ${150 + i * 100}ms both` }}>
                <Box sx={{ color: "secondary.main", display: "flex" }}><Icon icon={CheckmarkCircle02Icon} size={22} /></Box>
                <Typography sx={{ fontWeight: 600, opacity: 0.9 }}>{p}</Typography>
              </Stack>
            ))}
          </Stack>
        )}
        <Box sx={{ flex: 1 }} />
        <Typography variant="caption" sx={{ opacity: 0.5, zIndex: 1 }}>© {new Date().getFullYear()} Backstreet Rest</Typography>
      </Box>

      {/* Form side */}
      <Stack sx={{ p: { xs: 2, sm: 4 }, minHeight: "100dvh" }}>
        <Stack direction="row" sx={{ alignItems: "center" }}>
          {back && (
            <Button component={Link} href={back.href} color="inherit" startIcon={<Icon icon={ArrowLeft01Icon} size={18} />}>{back.label}</Button>
          )}
          <Box sx={{ flex: 1 }} />
          <LanguageMenu compact />
          <ColorModeToggle />
        </Stack>
        <Box sx={{ flex: 1, display: "grid", placeItems: "center", py: 3 }}>
          <Box sx={{ width: "100%", maxWidth: 420 }}>
            <Box sx={{ display: { xs: "flex", md: "none" }, justifyContent: "center", mb: 3 }}>
              <Image src="/img/icon-512.png" alt="Backstreet Rest 后街小憩" width={104} height={104} style={{ borderRadius: 24 }} priority />
            </Box>
            {children}
          </Box>
        </Box>
      </Stack>
    </Box>
  );
}
