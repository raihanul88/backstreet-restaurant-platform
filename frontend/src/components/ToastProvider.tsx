"use client";

import { createContext, useCallback, useContext, useState } from "react";
import Alert, { type AlertColor } from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";

type Toast = { id: number; msg: string; severity: AlertColor };
const ToastContext = createContext<(msg: string, severity?: AlertColor) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback((msg: string, severity: AlertColor = "success") => setToast({ id: Date.now(), msg, severity }), []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <Snackbar
        key={toast?.id}
        open={!!toast}
        autoHideDuration={3200}
        onClose={(_, reason) => reason !== "clickaway" && setToast(null)}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert severity={toast?.severity ?? "success"} variant="filled" onClose={() => setToast(null)} sx={{ borderRadius: 3, fontWeight: 600 }}>
          {toast?.msg}
        </Alert>
      </Snackbar>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
