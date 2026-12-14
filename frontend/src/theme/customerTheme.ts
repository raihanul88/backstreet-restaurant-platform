"use client";

import { alpha, createTheme } from "@mui/material/styles";

/**
 * Customer website theme: deep imperial crimson, temple gold headings, warm parchment text.
 * Scoped to the customer pages (see CustomerShell); the staff system keeps the light/dark theme.
 */
export const crimson = {
  bg: "#4A0A0C",
  bgDeep: "#2A0405",
  panel: "rgba(20, 2, 3, 0.55)",
  line: "#9E1C22",
  red: "#A3161C",
  redHover: "#C0232A",
  gold: "#E6B45E",
  goldSoft: "#F2D49B",
  text: "#F4E6D2",
  muted: "rgba(244, 230, 210, 0.72)",
};

const customerTheme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: crimson.red, dark: "#7E0F14", light: crimson.redHover, contrastText: "#fff" },
    secondary: { main: crimson.gold, contrastText: crimson.bgDeep },
    background: { default: crimson.bg, paper: "#3A0709" },
    text: { primary: crimson.text, secondary: crimson.muted },
    divider: alpha(crimson.gold, 0.18),
    success: { main: "#6FCF97" },
    warning: { main: "#F2B35A" },
    error: { main: "#FF7A7A" },
  },
  shape: { borderRadius: 6 },
  typography: {
    fontFamily: "var(--font-sans), system-ui, 'Segoe UI', Roboto, 'Noto Sans Bengali', 'Noto Sans SC', sans-serif",
    h1: { fontFamily: "var(--font-serif), Georgia, serif", fontWeight: 400, color: crimson.gold },
    h2: { fontFamily: "var(--font-serif), Georgia, serif", fontWeight: 400, color: crimson.gold },
    h3: { fontFamily: "var(--font-serif), Georgia, serif", fontWeight: 400, color: crimson.gold },
    h4: { fontFamily: "var(--font-serif), Georgia, serif", fontWeight: 400, color: crimson.gold },
    h5: { fontFamily: "var(--font-serif), Georgia, serif", fontWeight: 400, color: crimson.gold },
    h6: { fontFamily: "var(--font-caps), Georgia, serif", fontWeight: 600, letterSpacing: "0.04em", color: crimson.gold },
    button: { textTransform: "none", fontWeight: 600 },
    body1: { lineHeight: 1.75 },
    body2: { lineHeight: 1.7 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 4, paddingInline: 16 },
        contained: { boxShadow: `inset 0 -2px 0 rgba(0,0,0,.25)` },
        outlined: { borderColor: alpha(crimson.gold, 0.5), color: crimson.goldSoft },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { backgroundColor: crimson.panel, backgroundImage: "none", border: `1px solid ${alpha(crimson.gold, 0.14)}`, borderRadius: 6 } },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiDialog: { styleOverrides: { paper: { backgroundColor: "#3A0709", border: `1px solid ${alpha(crimson.gold, 0.25)}`, borderRadius: 8 } } },
    MuiDrawer: { styleOverrides: { paper: { backgroundColor: "#3A0709" } } },
    MuiChip: { styleOverrides: { root: { borderRadius: 4, fontWeight: 600 } } },
    MuiTextField: { defaultProps: { fullWidth: true, size: "small" } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 4, backgroundColor: "rgba(0,0,0,.18)", "& fieldset": { borderColor: alpha(crimson.gold, 0.28) } },
      },
    },
    MuiToggleButton: { styleOverrides: { root: { borderColor: alpha(crimson.gold, 0.28), "&.Mui-selected": { color: crimson.gold, backgroundColor: alpha(crimson.gold, 0.12) } } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 4 } } },
    MuiTab: { styleOverrides: { root: { textTransform: "none", fontWeight: 600 } } },
  },
});

export default customerTheme;
