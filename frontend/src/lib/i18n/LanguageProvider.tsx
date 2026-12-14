"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Lang } from "@/lib/types";
import { dict, type DictKey } from "./dictionary";

const IDX: Record<Lang, 0 | 1 | 2> = { en: 0, bn: 1, zh: 2 };
const STORAGE_KEY = "bs-lang";

type Vars = Record<string, string | number>;
type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: DictKey, vars?: Vars) => string;
  /** Translate an API error code (falls back to the generic error message). */
  te: (code: string, vars?: Vars) => string;
};

const LanguageContext = createContext<Ctx | null>(null);

function format(s: string, vars?: Vars) {
  if (!vars) return s;
  return Object.entries(vars).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), s);
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as Lang | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from storage after mount
      if (saved && saved in IDX) setLangState(saved);
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {}
  }, []);

  const value = useMemo<Ctx>(() => {
    const t = (key: DictKey, vars?: Vars) => format(dict[key]?.[IDX[lang]] ?? dict[key]?.[0] ?? key, vars);
    const te = (code: string, vars?: Vars) => {
      const k = ("e_" + code) as DictKey;
      return k in dict ? t(k, vars) : t("error");
    };
    return { lang, setLang, t, te };
  }, [lang, setLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useT() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useT must be used inside <LanguageProvider>");
  return ctx;
}
