"use client";

import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";
import { DiscountTag01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { useT } from "@/lib/i18n/LanguageProvider";
import { useCustomer } from "./CustomerProvider";

/** Manager-controlled welcome offer, shown once per browser per day. */
export default function WelcomePopup() {
  const { menu, setPromoCode } = useCustomer();
  const { t } = useT();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const b = menu?.branch;

  useEffect(() => {
    if (!b?.popup_on || !b.popup_title) return;
    const key = "bs-popup-" + new Date().toDateString();
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {}
    const id = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(id);
  }, [b?.popup_on, b?.popup_title]);

  if (!b) return null;
  return (
    <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
      <DialogContent sx={{ textAlign: "center", pt: 4 }}>
        <Chip color="secondary" icon={<Icon icon={DiscountTag01Icon} size={18} />} label={t("offers")} sx={{ mb: 2 }} />
        <Typography variant="h4" component="h2" sx={{ fontFamily: "var(--font-display)", mb: 1 }}>{b.popup_title}</Typography>
        {b.popup_text && <Typography color="text.secondary">{b.popup_text}</Typography>}
        {b.popup_code && (
          <Typography variant="h5" sx={{ mt: 2, border: 2, borderStyle: "dashed", borderColor: "secondary.main", borderRadius: 3, py: 1, letterSpacing: 2 }}>
            {b.popup_code}
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ justifyContent: "center", pb: 3 }}>
        <Button onClick={() => setOpen(false)} color="inherit">{t("close")}</Button>
        {b.popup_code && (
          <Button variant="contained" onClick={() => { setPromoCode(b.popup_code!); setOpen(false); toast(t("copied")); }}>
            {t("use_code")}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
