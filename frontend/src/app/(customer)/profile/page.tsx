"use client";

import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useState } from "react";
import { HelpCircleIcon, Location01Icon, Logout01Icon, ShoppingBag01Icon, Tag01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { LanguageMenu } from "@/components/ui";
import { useCustomer } from "@/features/customer/CustomerProvider";
import { LoginPrompt, PageContainer } from "@/features/customer/pieces";
import { api, errorCode } from "@/lib/api";
import { useT } from "@/lib/i18n/LanguageProvider";

export default function ProfilePage() {
  const { me, reloadMe } = useCustomer();
  const { t, te } = useT();
  const toast = useToast();
  const [edit, setEdit] = useState<{ name: string; phone: string; saved_place: string } | null>(null);
  const [pw, setPw] = useState<{ current: string; next: string } | null>(null);

  const logout = async () => {
    await api.post("/public/auth/logout");
    await reloadMe();
  };
  const saveProfile = async () => {
    try {
      await api.patch("/public/me", { name: edit!.name, phone: edit!.phone || null, saved_place: edit!.saved_place || null });
      await reloadMe();
      setEdit(null);
      toast(t("saved"));
    } catch (e) {
      toast(te(errorCode(e)), "error");
    }
  };
  const savePassword = async () => {
    try {
      await api.post("/public/auth/password", pw!);
      setPw(null);
      toast(t("saved"));
    } catch (e) {
      toast(te(errorCode(e)), "error");
    }
  };

  return (
    <PageContainer>
      <Box sx={{ maxWidth: 560, mx: "auto" }}>
        <Card sx={{ p: 2.5, mb: 2 }}>
          {me ? (
            <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
              <Avatar sx={{ width: 56, height: 56, bgcolor: "primary.main", fontSize: 22 }}>{me.name.slice(0, 1).toUpperCase()}</Avatar>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="h6">{t("welcome")}, {me.name}</Typography>
                <Typography color="text.secondary" noWrap>{me.email}</Typography>
              </Box>
            </Stack>
          ) : (
            <>
              <Typography variant="h6" sx={{ mb: 0.5 }}>{t("login")}</Typography>
              <LoginPrompt />
            </>
          )}
        </Card>

        {me && (
          <Card sx={{ p: 2.5, mb: 2 }}>
            <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 1 }}>
              <Typography variant="h6">{t("account")}</Typography>
              {!edit && <Button onClick={() => setEdit({ name: me.name, phone: me.phone ?? "", saved_place: me.saved_place ?? "" })}>{t("edit")}</Button>}
            </Stack>
            {edit ? (
              <Stack spacing={2}>
                <TextField label={t("full_name")} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                <TextField label={t("phone_optional")} value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} placeholder="01XXXXXXXXX" type="tel" />
                <TextField label={t("saved_spot")} value={edit.saved_place} onChange={(e) => setEdit({ ...edit, saved_place: e.target.value })} placeholder={t("delivery_spot_hint")} />
                <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                  <Button color="inherit" onClick={() => setEdit(null)}>{t("cancel")}</Button>
                  <Button variant="contained" onClick={saveProfile} disabled={!edit.name.trim()}>{t("save")}</Button>
                </Stack>
              </Stack>
            ) : (
              <Stack spacing={1}>
                {([[t("email"), me.email], [t("phone"), me.phone || t("not_set")], [t("saved_spot"), me.saved_place || t("not_set")]] as const).map(([k, v]) => (
                  <Stack key={k} direction="row" sx={{ justifyContent: "space-between", gap: 2 }}>
                    <Typography color="text.secondary">{k}</Typography>
                    <Typography sx={{ fontWeight: 700, textAlign: "right", wordBreak: "break-word" }}>{v}</Typography>
                  </Stack>
                ))}
              </Stack>
            )}
            <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: "divider" }}>
              {pw ? (
                <Stack spacing={2}>
                  <TextField label={t("current_password")} type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
                  <TextField label={t("new_password")} type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" helperText={t("password_hint")} />
                  <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                    <Button color="inherit" onClick={() => setPw(null)}>{t("cancel")}</Button>
                    <Button variant="contained" onClick={savePassword} disabled={!pw.current || pw.next.length < 8}>{t("save")}</Button>
                  </Stack>
                </Stack>
              ) : (
                <Button onClick={() => setPw({ current: "", next: "" })}>{t("change_password")}</Button>
              )}
            </Box>
          </Card>
        )}

        <Card>
          <List>
            <ListItemButton component={Link} href="/orders"><ListItemIcon><Icon icon={ShoppingBag01Icon} /></ListItemIcon><ListItemText primary={t("my_orders")} /></ListItemButton>
            <ListItemButton component={Link} href="/offers"><ListItemIcon><Icon icon={Tag01Icon} /></ListItemIcon><ListItemText primary={t("offers")} /></ListItemButton>
            <ListItemButton component={Link} href="/help"><ListItemIcon><Icon icon={HelpCircleIcon} /></ListItemIcon><ListItemText primary={t("help")} /></ListItemButton>
            <Stack direction="row" sx={{ px: 2, py: 1, alignItems: "center", justifyContent: "space-between" }}>
              <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}><Icon icon={Location01Icon} /><Typography>{t("language")}</Typography></Stack>
              <LanguageMenu compact />
            </Stack>
            {me && (
              <ListItemButton onClick={logout} sx={{ color: "error.main" }}>
                <ListItemIcon sx={{ color: "inherit" }}><Icon icon={Logout01Icon} /></ListItemIcon><ListItemText primary={t("logout")} />
              </ListItemButton>
            )}
          </List>
        </Card>
      </Box>
    </PageContainer>
  );
}
