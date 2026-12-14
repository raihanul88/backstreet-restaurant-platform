"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Clock01Icon, SmartPhone01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { msToOpen } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { PublicItem } from "@/lib/types";
import type { CartControls } from "./DishCard";
import { useCustomer } from "./CustomerProvider";

export function useCartControls() {
  const { cart, setQty, menu } = useCustomer();
  const canOrder = menu?.branch.is_open !== false;
  return (item: PublicItem): CartControls => ({ qty: cart[item.id] ?? 0, setQty: (q) => setQty(item.id, q), canOrder });
}

/** "We start taking orders in 2h 15m" banner with a live countdown. */
export function ClosedBanner() {
  const { menu } = useCustomer();
  const { t } = useT();
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    if (!menu || menu.branch.is_open) return;
    const tick = () => setMs(msToOpen(menu.branch.opening_hours));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [menu]);
  if (!menu || menu.branch.is_open) return null;
  const fmt = (v: number) => {
    const s = Math.floor(v / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m ${String(sec).padStart(2, "0")}s`;
  };
  return (
    <Alert severity="warning" icon={<Icon icon={Clock01Icon} />} sx={{ borderRadius: 4, mb: 2, alignItems: "center" }}>
      <Typography sx={{ fontWeight: 800 }}>{t("closed_now")}</Typography>
      <Typography variant="body2">
        {menu.branch.closed_message || (ms != null && menu.branch.store_status === "auto" ? t("opens_in", { t: fmt(ms) }) : "")}
      </Typography>
    </Alert>
  );
}

/** Card asking the visitor to log in; sends them to /login and back here afterwards. */
export function LoginPrompt({ message }: { message?: string }) {
  const { t } = useT();
  const path = usePathname();
  return (
    <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
      <Typography color="text.secondary">{message ?? t("guest_hint")}</Typography>
      <Button component={Link} href={`/login?next=${encodeURIComponent(path)}`} variant="contained" size="large"
        startIcon={<Icon icon={SmartPhone01Icon} size={18} />}>
        {t("login")}
      </Button>
    </Stack>
  );
}

export function PageContainer({ children }: { children: React.ReactNode }) {
  return <Box sx={{ py: { xs: 2, md: 4 } }}>{children}</Box>;
}
