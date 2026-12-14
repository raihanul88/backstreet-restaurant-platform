"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { EyeIcon, LockPasswordIcon, Mail01Icon, UserIcon, ViewOffIcon } from "@hugeicons/core-free-icons";
import AuthLayout from "@/components/AuthLayout";
import Icon from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { api, errorCode } from "@/lib/api";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { WebCustomer } from "@/lib/types";

type Mode = "login" | "signup";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginView />
    </Suspense>
  );
}

/** Only allow redirects back into the customer site (never another origin or the staff area). */
function safeNext(raw: string | null) {
  return raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/staff") && !raw.startsWith("/login") ? raw : "/profile";
}

function LoginView() {
  const { t, te } = useT();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const { mutate } = useSWRConfig();
  const { data: me } = useSWR<WebCustomer | null>("/public/me");

  const [mode, setMode] = useState<Mode>(params.get("mode") === "signup" ? "signup" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // Already logged in? Go straight on.
  useEffect(() => {
    if (me && !busy) router.replace(next);
  }, [me, busy, next, router]);

  const switchMode = (m: Mode) => {
    setMode(m);
    setErr("");
    setPassword("");
    setConfirm("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (mode === "signup") {
      if (password.length < 8) return setErr(te("password_too_short"));
      if (password !== confirm) return setErr(t("passwords_differ"));
    }
    setBusy(true);
    try {
      const r = mode === "signup"
        ? await api.post<{ me: WebCustomer }>("/public/auth/register", { name, email, password })
        : await api.post<{ me: WebCustomer }>("/public/auth/login", { email, password });
      await mutate("/public/me", r.me, { revalidate: false });
      toast(`${t("welcome")}, ${r.me.name}!`);
      router.replace(next);
    } catch (e) {
      setErr(te(errorCode(e)));
      setPassword("");
      setConfirm("");
      setBusy(false);
    }
  };

  const eye = (
    <InputAdornment position="end">
      <Tooltip title={t("show_password")}>
        <IconButton aria-label={t("show_password")} onClick={() => setShow((s) => !s)} edge="end">
          <Icon icon={show ? ViewOffIcon : EyeIcon} size={20} />
        </IconButton>
      </Tooltip>
    </InputAdornment>
  );
  const lock = <InputAdornment position="start"><Icon icon={LockPasswordIcon} size={20} /></InputAdornment>;

  return (
    <AuthLayout hero={t("login_hero")} perks={[t("login_perk1"), t("login_perk2"), t("login_perk3")]} back={{ href: "/", label: t("back_home") }}>
      <Box sx={{ textAlign: "center", mb: 2.5 }}>
        <Typography variant="h4" component="h1">{mode === "login" ? t("login") : t("signup_title")}</Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>{mode === "login" ? t("login_sub") : t("signup_sub")}</Typography>
      </Box>

      <Tabs value={mode} onChange={(_, v) => switchMode(v)} variant="fullWidth"
        sx={{ mb: 3, bgcolor: "action.hover", borderRadius: 99, p: 0.5, minHeight: 0,
          "& .MuiTabs-indicator": { height: "100%", borderRadius: 99, bgcolor: "background.paper", boxShadow: 1, zIndex: 0 },
          "& .MuiTab-root": { zIndex: 1, minHeight: 40, borderRadius: 99 } }}>
        <Tab value="login" label={t("login")} />
        <Tab value="signup" label={t("signup")} />
      </Tabs>

      <Stack component="form" spacing={2.25} onSubmit={submit} key={mode} sx={{ animation: "bs-fade-up .3s both" }} noValidate>
        {mode === "signup" && (
          <TextField label={t("full_name")} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required autoFocus size="medium"
            slotProps={{ htmlInput: { maxLength: 80 }, input: { startAdornment: <InputAdornment position="start"><Icon icon={UserIcon} size={20} /></InputAdornment> } }} />
        )}
        <TextField label={t("email")} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required size="medium"
          autoFocus={mode === "login"}
          slotProps={{ htmlInput: { maxLength: 254 }, input: { startAdornment: <InputAdornment position="start"><Icon icon={Mail01Icon} size={20} /></InputAdornment> } }} />
        <TextField label={t("password")} type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required size="medium"
          autoComplete={mode === "login" ? "current-password" : "new-password"} helperText={mode === "signup" ? t("password_hint") : undefined}
          slotProps={{ htmlInput: { maxLength: 72 }, input: { startAdornment: lock, endAdornment: eye } }} />
        {mode === "signup" && (
          <TextField label={t("confirm_password")} type={show ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} required size="medium"
            autoComplete="new-password" error={!!confirm && confirm !== password} helperText={confirm && confirm !== password ? t("passwords_differ") : undefined}
            slotProps={{ htmlInput: { maxLength: 72 }, input: { startAdornment: lock } }} />
        )}
        {err && <Alert severity="error" sx={{ borderRadius: 3 }}>{err}</Alert>}
        <Button type="submit" variant="contained" size="large"
          disabled={busy || !email || !password || (mode === "signup" && (!name.trim() || !confirm))}>
          {busy ? <CircularProgress size={24} color="inherit" /> : mode === "login" ? t("login") : t("create_account")}
        </Button>
        <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center" }}>
          {mode === "login" ? t("no_account") : t("have_account")}{" "}
          <Button size="small" onClick={() => switchMode(mode === "login" ? "signup" : "login")} sx={{ px: 1, minWidth: 0 }}>
            {mode === "login" ? t("create_account") : t("login")}
          </Button>
        </Typography>
        {mode === "login" && <Typography variant="caption" color="text.secondary" sx={{ textAlign: "center" }}>{t("forgot_customer")}</Typography>}
      </Stack>
    </AuthLayout>
  );
}
