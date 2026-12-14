"use client";

import { alpha, createTheme } from "@mui/material/styles";

// Backstreet brand: deep crimson + temple gold on warm cream (from the original site's theme.css).
const brand = {
  red: "#8E1B22",
  redDark: "#6B1218",
  redLight: "#B53A40",
  gold: "#C99A2E",
  goldSoft: "#F3E3B5",
  cream: "#F6EEDC",
  paper: "#FFFBF3",
  ink: "#2B1A14",
  muted: "#6E5A4C",
};

const theme = createTheme({
  cssVariables: { colorSchemeSelector: "data" },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: brand.red, dark: brand.redDark, light: brand.redLight, contrastText: "#fff" },
        secondary: { main: brand.gold, contrastText: brand.ink },
        background: { default: brand.cream, paper: brand.paper },
        text: { primary: brand.ink, secondary: brand.muted },
        divider: alpha(brand.ink, 0.1),
        success: { main: "#2E7D4F" },
        warning: { main: "#D9822B" },
      },
    },
    dark: {
      palette: {
        primary: { main: "#E0575E", dark: brand.red, light: "#F08A8F", contrastText: "#fff" },
        secondary: { main: "#E2B754", contrastText: "#1A0F0B" },
        background: { default: "#140D0B", paper: "#1F1512" },
        text: { primary: "#F6EEDC", secondary: "#C9B8A8" },
        divider: alpha("#F6EEDC", 0.12),
        success: { main: "#5CC48A" },
        warning: { main: "#F0A35A" },
      },
    },
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: "var(--font-sans), system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Bengali', 'Noto Sans SC', sans-serif",
    h1: { fontFamily: "var(--font-display), var(--font-sans), serif", fontWeight: 800, letterSpacing: "-0.02em" },
    h2: { fontFamily: "var(--font-display), var(--font-sans), serif", fontWeight: 800, letterSpacing: "-0.02em" },
    h3: { fontFamily: "var(--font-display), var(--font-sans), serif", fontWeight: 700, letterSpacing: "-0.01em" },
    h4: { fontWeight: 800, letterSpacing: "-0.01em" },
    h5: { fontWeight: 700 },
    h6: { fontWeight: 700 },
    button: { textTransform: "none", fontWeight: 700, letterSpacing: 0 },
    overline: { fontWeight: 800, letterSpacing: "0.08em" },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 999, paddingInline: 18 },
        sizeLarge: { paddingBlock: 12, fontSize: "1rem" },
      },
    },
    MuiIconButton: { styleOverrides: { root: { borderRadius: 12 } } },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: ({ theme }) => ({
          borderRadius: 20,
          border: `1px solid ${theme.vars.palette.divider}`,
          backgroundImage: "none",
        }),
      },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 700, borderRadius: 999 } } },
    MuiTextField: { defaultProps: { fullWidth: true, size: "small" } },
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 12 } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 24 } } },
    MuiTooltip: { defaultProps: { arrow: true } },
    MuiAppBar: { defaultProps: { elevation: 0, color: "inherit" } },
    MuiTab: { styleOverrides: { root: { textTransform: "none", fontWeight: 700, minHeight: 44 } } },
    MuiTableCell: { styleOverrides: { head: { fontWeight: 700 } } },
    MuiListItemButton: { styleOverrides: { root: { borderRadius: 12 } } },
  },
});

export default theme;
export { brand };
