"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import Grid from "@mui/material/Grid";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import useSWR from "swr";
import { Add01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { useStaff } from "@/features/staff/StaffProvider";
import { api, errorCode } from "@/lib/api";
import { DAYS } from "@/lib/format";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { Branch, OpeningHours, Rider, Role, Staff } from "@/lib/types";

export default function SettingsPage() {
  const { t } = useT();
  const { can } = useStaff();
  const isManager = can();
  const [tab, setTab] = useState(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "account" ? "account" : isManager ? "store" : "account");
  return (
    <Box sx={{ p: { xs: 1.5, md: 2.5 }, maxWidth: 1100, mx: "auto", width: "100%" }}>
      <Typography variant="h5" sx={{ mb: 1 }}>{t("settings")}</Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" sx={{ mb: 2 }}>
        {isManager && <Tab value="store" label={t("store")} />}
        {isManager && <Tab value="website" label={t("website")} />}
        {isManager && <Tab value="staff" label={t("staff")} />}
        {isManager && <Tab value="riders" label={t("riders")} />}
        <Tab value="account" label={t("change_password")} />
      </Tabs>
      {tab === "store" && <BranchForm section="store" />}
      {tab === "website" && <BranchForm section="website" />}
      {tab === "staff" && <StaffTab />}
      {tab === "riders" && <RidersTab />}
      {tab === "account" && <AccountTab />}
    </Box>
  );
}

function BranchForm({ section }: { section: "store" | "website" }) {
  const { t, te } = useT();
  const toast = useToast();
  const { reload } = useStaff();
  const { data, mutate } = useSWR<Branch>("/branch");
  const [f, setF] = useState<Partial<Branch> | null>(null);
  const v = f ?? data;
  if (!v) return null;
  const set = (patch: Partial<Branch>) => setF({ ...v, ...patch });
  const txt = (k: keyof Branch, label: string, extra?: object) => (
    <TextField label={label} value={(v[k] as string | number | null) ?? ""} onChange={(e) => set({ [k]: e.target.value } as Partial<Branch>)} {...extra} />
  );
  const hours = (v.opening_hours ?? {}) as OpeningHours;
  const setDay = (d: (typeof DAYS)[number], patch: object) => set({ opening_hours: { ...hours, [d]: { open: "10:00", close: "22:00", ...hours[d], ...patch } } });

  const save = async () => {
    const num = (x: unknown) => Number(x ?? 0);
    const body = section === "store" ? {
      name: v.name, phone: v.phone, address: v.address, vat_percent: num(v.vat_percent), service_charge_percent: num(v.service_charge_percent),
      delivery_charge: num(v.delivery_charge), store_status: v.store_status, closed_message: v.closed_message, opening_hours: v.opening_hours,
      wifi_name: v.wifi_name, wifi_password: v.wifi_password, payments_test_mode: v.payments_test_mode,
      bkash_number: v.bkash_number, nagad_number: v.nagad_number,
    } : {
      special_en: v.special_en, special_bn: v.special_bn, special_zh: v.special_zh, facebook_url: v.facebook_url,
      popup_on: v.popup_on, popup_title: v.popup_title, popup_text: v.popup_text, popup_code: v.popup_code,
    };
    try {
      await api.patch("/branch", body);
      setF(null);
      mutate();
      reload();
      toast(t("saved"));
    } catch (e) {
      toast(te(errorCode(e)), "error");
    }
  };

  return (
    <Card sx={{ p: { xs: 2, md: 3 } }}>
      {section === "store" ? (
        <Grid container spacing={2}>
          <Grid size={12}>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("store_status")}</Typography>
            <ToggleButtonGroup exclusive color="primary" value={v.store_status} onChange={(_, s) => s && set({ store_status: s })}>
              <ToggleButton value="auto">{t("st_auto")}</ToggleButton>
              <ToggleButton value="open">{t("st_open")}</ToggleButton>
              <ToggleButton value="closed">{t("st_closed")}</ToggleButton>
            </ToggleButtonGroup>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>{txt("name", t("app_name"))}</Grid>
          <Grid size={{ xs: 12, md: 6 }}>{txt("phone", t("phone"))}</Grid>
          <Grid size={12}>{txt("address", t("address"))}</Grid>
          <Grid size={{ xs: 4 }}>{txt("vat_percent", t("vat_percent"), { type: "number" })}</Grid>
          <Grid size={{ xs: 4 }}>{txt("service_charge_percent", t("service_percent"), { type: "number" })}</Grid>
          <Grid size={{ xs: 4 }}>{txt("delivery_charge", t("delivery_charge"), { type: "number" })}</Grid>
          <Grid size={12}>{txt("closed_message", t("closed_message"))}</Grid>
          <Grid size={12}>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("opening_hours")}</Typography>
            <Stack spacing={1}>
              {DAYS.map((d) => {
                const h = hours[d];
                return (
                  <Stack key={d} direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                    <Typography sx={{ width: 48, textTransform: "capitalize", fontWeight: 700 }}>{d}</Typography>
                    <Switch checked={!h?.closed} onChange={(e) => setDay(d, { closed: !e.target.checked })} />
                    <TextField type="time" value={h?.open ?? "10:00"} disabled={h?.closed} onChange={(e) => setDay(d, { open: e.target.value })} sx={{ width: 130 }} />
                    <Typography>–</Typography>
                    <TextField type="time" value={h?.close ?? "22:00"} disabled={h?.closed} onChange={(e) => setDay(d, { close: e.target.value })} sx={{ width: 130 }} />
                  </Stack>
                );
              })}
            </Stack>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>{txt("wifi_name", `${t("wifi")} SSID`)}</Grid>
          <Grid size={{ xs: 12, md: 6 }}>{txt("wifi_password", `${t("wifi")} ${t("password")}`)}</Grid>
          <Grid size={{ xs: 12, md: 6 }}>{txt("bkash_number", t("bkash_number"))}</Grid>
          <Grid size={{ xs: 12, md: 6 }}>{txt("nagad_number", t("nagad_number"))}</Grid>
          <Grid size={12}>
            <FormControlLabel control={<Switch checked={!!v.payments_test_mode} onChange={(e) => set({ payments_test_mode: e.target.checked })} />} label={t("payments_test")} />
          </Grid>
        </Grid>
      ) : (
        <Grid container spacing={2}>
          <Grid size={12}><Typography variant="subtitle2">{t("special")}</Typography></Grid>
          <Grid size={{ xs: 12, md: 4 }}>{txt("special_en", "EN")}</Grid>
          <Grid size={{ xs: 12, md: 4 }}>{txt("special_bn", "BN")}</Grid>
          <Grid size={{ xs: 12, md: 4 }}>{txt("special_zh", "ZH")}</Grid>
          <Grid size={12}>{txt("facebook_url", t("facebook"))}</Grid>
          <Grid size={12}>
            <FormControlLabel control={<Switch checked={!!v.popup_on} onChange={(e) => set({ popup_on: e.target.checked })} />} label={t("popup")} />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>{txt("popup_title", t("popup_title"))}</Grid>
          <Grid size={{ xs: 12, md: 6 }}>{txt("popup_code", t("popup_code"))}</Grid>
          <Grid size={12}>{txt("popup_text", t("popup_text"), { multiline: true, minRows: 2 })}</Grid>
        </Grid>
      )}
      <Stack direction="row" sx={{ justifyContent: "flex-end", mt: 3 }}>
        <Button variant="contained" size="large" onClick={save} disabled={!f}>{t("save")}</Button>
      </Stack>
    </Card>
  );
}

function StaffTab() {
  const { t, te } = useT();
  const toast = useToast();
  const { staff: me } = useStaff();
  const { data: staff = [], mutate } = useSWR<Staff[]>("/staff");
  const [edit, setEdit] = useState<(Partial<Staff> & { password?: string }) | null>(null);
  const save = async () => {
    const f = edit!;
    try {
      if (f.id) await api.patch(`/staff/${f.id}`, { full_name: f.full_name, role: f.role, email: f.email, active: f.active, ...(f.password ? { password: f.password } : {}) });
      else await api.post("/staff", { full_name: f.full_name, email: f.email, role: f.role, password: f.password });
      setEdit(null);
      mutate();
      toast(t("saved"));
    } catch (e) {
      toast(te(errorCode(e)), "error");
    }
  };
  return (
    <>
      <Stack direction="row" sx={{ justifyContent: "flex-end", mb: 2 }}>
        <Button variant="contained" startIcon={<Icon icon={Add01Icon} size={18} />} onClick={() => setEdit({ role: "cashier", active: true })}>{t("add_staff")}</Button>
      </Stack>
      <Grid container spacing={1.5}>
        {staff.map((s) => (
          <Grid key={s.id} size={{ xs: 12, sm: 6, md: 4 }}>
            <Card sx={{ p: 2, opacity: s.active ? 1 : 0.55, cursor: "pointer" }} onClick={() => setEdit(s)}>
              <Typography sx={{ fontWeight: 800 }}>{s.full_name}{s.id === me.id ? " (you)" : ""}</Typography>
              <Typography variant="body2" color="text.secondary">{s.email}</Typography>
              <Chip size="small" sx={{ mt: 1 }} color={s.role === "manager" ? "primary" : "default"} label={t(`role_${s.role}`)} />
            </Card>
          </Grid>
        ))}
      </Grid>
      <Dialog open={!!edit} onClose={() => setEdit(null)} fullWidth maxWidth="xs">
        {edit && (
          <>
            <DialogTitle>{edit.id ? t("edit") : t("add_staff")}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ mt: 1 }}>
                <TextField label={t("full_name")} value={edit.full_name ?? ""} onChange={(e) => setEdit({ ...edit, full_name: e.target.value })} />
                <TextField label={t("email")} type="email" value={edit.email ?? ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} />
                <TextField select label={t("role")} value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value as Role })} disabled={edit.id === me.id}>
                  {(["cashier", "kitchen", "manager"] as Role[]).map((r) => <MenuItem key={r} value={r}>{t(`role_${r}`)}</MenuItem>)}
                </TextField>
                <TextField label={edit.id ? t("new_password") : t("password")} type="password" value={edit.password ?? ""} onChange={(e) => setEdit({ ...edit, password: e.target.value })} helperText="min. 8" />
                {edit.id && edit.id !== me.id && (
                  <FormControlLabel control={<Switch checked={!!edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />} label={t("active")} />
                )}
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setEdit(null)} color="inherit">{t("cancel")}</Button>
              <Button variant="contained" onClick={save}>{t("save")}</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}

function RidersTab() {
  const { t, te } = useT();
  const toast = useToast();
  const { data: riders = [], mutate } = useSWR<Rider[]>("/riders");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const run = async (fn: () => Promise<unknown>) => { try { await fn(); mutate(); } catch (e) { toast(te(errorCode(e)), "error"); } };
  return (
    <Card sx={{ p: 2 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mb: 2 }}>
        <TextField label={t("full_name")} value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label={t("phone")} value={phone} onChange={(e) => setPhone(e.target.value)} />
        <Button variant="contained" disabled={!name} sx={{ flexShrink: 0 }} onClick={() => run(async () => { await api.post("/riders", { name, phone }); setName(""); setPhone(""); })}>{t("add_rider")}</Button>
      </Stack>
      {riders.map((r) => (
        <Stack key={r.id} direction="row" sx={{ alignItems: "center", py: 1, borderTop: 1, borderColor: "divider" }}>
          <Box sx={{ flex: 1 }}>
            <Typography sx={{ fontWeight: 700 }}>{r.name}</Typography>
            <Typography variant="body2" color="text.secondary">{r.phone}</Typography>
          </Box>
          <Switch checked={r.active} onChange={(e) => run(() => api.patch(`/riders/${r.id}`, { active: e.target.checked }))} />
        </Stack>
      ))}
    </Card>
  );
}

function AccountTab() {
  const { t, te } = useT();
  const toast = useToast();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const save = async () => {
    try {
      await api.post("/auth/password", { current: cur, next });
      setCur("");
      setNext("");
      toast(t("saved"));
    } catch (e) {
      toast(te(errorCode(e)), "error");
    }
  };
  return (
    <Card sx={{ p: 3, maxWidth: 420 }}>
      <Stack spacing={2}>
        <TextField label={t("current_password")} type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" />
        <TextField label={t("new_password")} type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" helperText="min. 8" />
        <Button variant="contained" onClick={save} disabled={!cur || next.length < 8}>{t("change_password")}</Button>
      </Stack>
    </Card>
  );
}
