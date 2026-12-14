"use client";

import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Analytics01Icon, ArrowLeftDoubleIcon, ArrowRightDoubleIcon, ChefHatIcon, DashboardSquare01Icon, DeliveryTruck01Icon,
  Globe02Icon, LockPasswordIcon, Logout01Icon, Menu01Icon, MenuRestaurantIcon, Settings02Icon, TableRoundIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import Icon from "@/components/Icon";
import { ColorModeToggle, LanguageMenu } from "@/components/ui";
import { api } from "@/lib/api";
import { useStored } from "@/lib/hooks";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { DictKey } from "@/lib/i18n/dictionary";
import type { Role } from "@/lib/types";
import { useStaff } from "./StaffProvider";

type NavItem = { href: string; label: DictKey; icon: IconSvgElement; roles: Role[] };

const SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: "Service",
    items: [
      { href: "/staff/pos", label: "pos", icon: DashboardSquare01Icon, roles: ["cashier"] },
      { href: "/staff/delivery", label: "delivery", icon: DeliveryTruck01Icon, roles: ["cashier"] },
      { href: "/staff/kitchen", label: "kitchen", icon: ChefHatIcon, roles: ["cashier", "kitchen"] },
    ],
  },
  {
    title: "Manage",
    items: [
      { href: "/staff/menu", label: "menu", icon: MenuRestaurantIcon, roles: [] },
      { href: "/staff/tables", label: "tables", icon: TableRoundIcon, roles: [] },
      { href: "/staff/reports", label: "reports", icon: Analytics01Icon, roles: [] },
      { href: "/staff/settings", label: "settings", icon: Settings02Icon, roles: [] },
    ],
  },
];

const WIDE = 260;
const MINI = 76;

export default function StaffShell({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("lg"), { noSsr: true });
  const [collapsed, setCollapsed] = useStored("bs-staff-sidebar-mini", false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mini = desktop && collapsed;
  const width = mini ? MINI : WIDE;

  return (
    <Box sx={{ minHeight: "100dvh", display: "flex" }}>
      {desktop ? (
        <Box component="nav" className="no-print"
          sx={{ width, flexShrink: 0, position: "sticky", top: 0, height: "100dvh", borderRight: 1, borderColor: "divider", bgcolor: "background.paper",
            transition: "width .2s ease", overflowX: "hidden" }}>
          <SidebarContent mini={mini} onToggleMini={() => setCollapsed(!collapsed)} />
        </Box>
      ) : (
        <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} className="no-print"
          slotProps={{ paper: { sx: { width: WIDE, borderRadius: 0 } } }}>
          <SidebarContent mini={false} onNavigate={() => setMobileOpen(false)} />
        </Drawer>
      )}

      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        {/* Phones/tablets only: a slim strip with the menu button (no navigation links here). */}
        {!desktop && (
          <Stack direction="row" className="no-print"
            sx={{ position: "sticky", top: 0, zIndex: 1100, alignItems: "center", gap: 1, px: 1, height: 52, bgcolor: "background.paper", borderBottom: 1, borderColor: "divider" }}>
            <IconButton aria-label="Open menu" onClick={() => setMobileOpen(true)}><Icon icon={Menu01Icon} /></IconButton>
            <Image src="/img/icon-192.png" alt="" width={32} height={32} style={{ borderRadius: 8 }} />
            <Typography sx={{ fontWeight: 800 }}>Backstreet Rest</Typography>
          </Stack>
        )}
        <Box component="main" sx={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>{children}</Box>
      </Box>
    </Box>
  );
}

function SidebarContent({ mini, onToggleMini, onNavigate }: { mini: boolean; onToggleMini?: () => void; onNavigate?: () => void }) {
  const { staff, branch, can } = useStaff();
  const { t } = useT();
  const path = usePathname();
  const router = useRouter();
  const [acct, setAcct] = useState<HTMLElement | null>(null);
  const logout = async () => { await api.post("/auth/logout"); router.replace("/staff/login"); };

  return (
    <Stack sx={{ height: "100%", width: mini ? MINI : WIDE }}>
      {/* brand */}
      <Stack component={Link} href="/staff" onClick={onNavigate} direction="row" spacing={1.25}
        sx={{ alignItems: "center", px: mini ? 1.75 : 2.25, py: 2, minHeight: 76 }}>
        <Image src="/img/icon-192.png" alt="Backstreet Rest" width={42} height={42} style={{ borderRadius: 10, flexShrink: 0 }} />
        {!mini && (
          <Box sx={{ minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: 800, lineHeight: 1.2 }}>{branch.name}</Typography>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", mt: 0.25 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: branch.is_open ? "success.main" : "text.disabled" }} />
              <Typography variant="caption" color="text.secondary">{branch.is_open ? t("open_now") : t("st_closed")}</Typography>
            </Stack>
          </Box>
        )}
      </Stack>
      <Divider />

      {/* navigation */}
      <Box sx={{ flex: 1, overflowY: "auto", overflowX: "hidden", py: 1 }}>
        {SECTIONS.map((sec) => {
          const items = sec.items.filter((n) => can(...n.roles));
          if (!items.length) return null;
          return (
            <Box key={sec.title} sx={{ mb: 1 }}>
              {!mini ? (
                <Typography variant="overline" color="text.secondary" sx={{ display: "block", px: 3, pt: 1, fontSize: 11 }}>{sec.title}</Typography>
              ) : <Divider sx={{ mx: 2, my: 1 }} />}
              <List disablePadding sx={{ px: 1.25 }}>
                {items.map((n) => {
                  const on = path.startsWith(n.href);
                  const button = (
                    <ListItemButton key={n.href} component={Link} href={n.href} onClick={onNavigate} selected={on}
                      sx={{ mb: 0.5, minHeight: 46, px: mini ? 0 : 1.5, justifyContent: mini ? "center" : "flex-start", position: "relative",
                        "&.Mui-selected": { bgcolor: "action.selected", color: "primary.main" },
                        "&.Mui-selected::before": { content: '""', position: "absolute", left: mini ? 2 : -10, top: 10, bottom: 10, width: 4, borderRadius: 4, bgcolor: "primary.main" } }}>
                      <ListItemIcon sx={{ minWidth: 0, mr: mini ? 0 : 1.75, color: on ? "primary.main" : "text.secondary" }}>
                        <Icon icon={n.icon} size={22} stroke={on ? 2.1 : 1.7} />
                      </ListItemIcon>
                      {!mini && <ListItemText primary={t(n.label)} slotProps={{ primary: { sx: { fontWeight: on ? 800 : 600 } } }} />}
                    </ListItemButton>
                  );
                  return mini ? <Tooltip key={n.href} title={t(n.label)} placement="right">{button}</Tooltip> : button;
                })}
              </List>
            </Box>
          );
        })}
      </Box>

      {/* footer: language, theme, collapse, account */}
      <Divider />
      <Stack direction={mini ? "column" : "row"} sx={{ alignItems: "center", justifyContent: "space-between", px: 1, py: 0.75 }}>
        <Stack direction={mini ? "column" : "row"} sx={{ alignItems: "center" }}>
          <LanguageMenu compact />
          <ColorModeToggle />
          {!mini && <Chip size="small" variant="outlined" icon={<Icon icon={Globe02Icon} size={14} />} label="Site" component={Link} href="/" clickable sx={{ ml: 0.5 }} />}
        </Stack>
        {onToggleMini && (
          <Tooltip title={mini ? "Expand" : "Collapse"} placement="right">
            <IconButton aria-label={mini ? "Expand sidebar" : "Collapse sidebar"} onClick={onToggleMini}>
              <Icon icon={mini ? ArrowRightDoubleIcon : ArrowLeftDoubleIcon} size={20} />
            </IconButton>
          </Tooltip>
        )}
      </Stack>
      <Divider />
      <ListItemButton onClick={(e) => setAcct(e.currentTarget)} sx={{ flex: "none", m: 1, px: mini ? 0 : 1.25, justifyContent: mini ? "center" : "flex-start", gap: 1.25 }}>
        <Avatar sx={{ width: 36, height: 36, bgcolor: "primary.main", fontSize: 15 }}>{staff.full_name.slice(0, 1)}</Avatar>
        {!mini && (
          <Box sx={{ minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: 700, fontSize: 14 }}>{staff.full_name}</Typography>
            <Typography noWrap variant="caption" color="text.secondary">{t(`role_${staff.role}`)}</Typography>
          </Box>
        )}
      </ListItemButton>
      <Menu anchorEl={acct} open={!!acct} onClose={() => setAcct(null)} anchorOrigin={{ vertical: "top", horizontal: "right" }} transformOrigin={{ vertical: "bottom", horizontal: "left" }}>
        <Box sx={{ px: 2, py: 1 }}>
          <Typography sx={{ fontWeight: 800 }}>{staff.full_name}</Typography>
          <Typography variant="body2" color="text.secondary">{staff.email}</Typography>
        </Box>
        <Divider />
        <MenuItem onClick={() => { setAcct(null); onNavigate?.(); router.push("/staff/settings?tab=account"); }}>
          <ListItemIcon><Icon icon={LockPasswordIcon} size={18} /></ListItemIcon>{t("change_password")}
        </MenuItem>
        <MenuItem onClick={logout} sx={{ color: "error.main" }}>
          <ListItemIcon sx={{ color: "inherit" }}><Icon icon={Logout01Icon} size={18} /></ListItemIcon>{t("logout")}
        </MenuItem>
      </Menu>
    </Stack>
  );
}
