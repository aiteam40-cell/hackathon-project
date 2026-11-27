"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { LANG_COOKIE, translate, type Key, type Lang } from "./index";

interface Ctx { lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string }
const I18nContext = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (k) => translate("en", k) });
export const useT = () => useContext(I18nContext);

export function I18nProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
  }, []);
  const value = useMemo<Ctx>(() => ({ lang, setLang, t: (k) => translate(lang, k) }), [lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
