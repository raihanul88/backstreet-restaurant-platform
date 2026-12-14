"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EyeIcon, LockPasswordIcon, Mail01Icon, ViewOffIcon } from "@hugeicons/core-free-icons";
import AuthLayout from "@/components/AuthLayout";
import Icon from "@/components/Icon";
import { api, errorCode } from "@/lib/api";
import { useT } from "@/lib/i18n/LanguageProvider";

export default function StaffLoginPage() {
  const { t, te } = useT();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api.post("/auth/login", { email, password });
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(next?.startsWith("/staff/") ? next : "/staff");
    } catch (e) {
      setErr(te(errorCode(e)));
      setPassword("");
      setBusy(false);
    }
  };

  return (
    <AuthLayout hero={t("staff_hero")} perks={[t("pos"), t("kitchen"), t("delivery"), t("reports")]} back={{ href: "/", label: t("customer_site") }}>
      <Box sx={{ textAlign: "center", mb: 3 }}>
        <Typography variant="overline" color="primary">{t("staff")}</Typography>
        <Typography variant="h4" component="h1">{t("staff_login")}</Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>{t("staff_sub")}</Typography>
      </Box>
      <Stack component="form" spacing={2.5} onSubmit={submit} sx={{ animation: "bs-fade-up .35s both" }}>
        <TextField label={t("email")} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required autoFocus size="medium"
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Icon icon={Mail01Icon} size={20} /></InputAdornment> } }} />
        <TextField label={t("password")} type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required size="medium"
          slotProps={{
            input: {
              startAdornment: <InputAdornment position="start"><Icon icon={LockPasswordIcon} size={20} /></InputAdornment>,
              endAdornment: (
                <InputAdornment position="end">
                  <Tooltip title={t("show_password")}>
                    <IconButton aria-label={t("show_password")} onClick={() => setShow((s) => !s)} edge="end">
                      <Icon icon={show ? ViewOffIcon : EyeIcon} size={20} />
                    </IconButton>
                  </Tooltip>
                </InputAdornment>
              ),
            },
          }} />
        {err && <Alert severity="error" sx={{ borderRadius: 3 }}>{err}</Alert>}
        <Button type="submit" variant="contained" size="large" disabled={busy || !email || !password}>
          {busy ? <CircularProgress size={24} color="inherit" /> : t("login")}
        </Button>
        <Typography variant="caption" color="text.secondary" sx={{ textAlign: "center" }}>{t("forgot_password")}</Typography>
      </Stack>
    </AuthLayout>
  );
}
