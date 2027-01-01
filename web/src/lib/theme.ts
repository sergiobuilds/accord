// 라이트·다크 모드 + Meta Astryx 공식 테마(Neutral / Stone) 관리.
// <Theme theme={themes[slug]} mode={mode}>와 html[data-theme]을 1:1로 동기화한다.
import { useEffect, useState } from "react";
import { defaultThemeSlug, themes, type ThemeSlug } from "../astryx-themes";

export type ThemeChoice = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
const KEY = "accord.theme";
const SLUG_KEY = "accord.astryx.theme";
const EVT = "accord:theme-change";
const SLUG_EVT = "accord:theme-slug-change";

export function getTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch { return "system"; }
}

export function applyTheme(choice: ThemeChoice = getTheme()) {
  const dark = choice === "dark" || (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const resolved: ResolvedTheme = dark ? "dark" : "light";
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
  window.dispatchEvent(new CustomEvent(EVT, { detail: resolved }));
}

export function setTheme(choice: ThemeChoice) {
  try {
    if (choice === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch { /* Apply the choice for this page if storage is unavailable. */ }
  applyTheme(choice);
}

export function currentTheme(): ResolvedTheme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function useResolvedTheme(): ResolvedTheme {
  const [resolved, setResolved] = useState<ResolvedTheme>(currentTheme);
  useEffect(() => {
    const sync = () => setResolved(currentTheme());
    window.addEventListener(EVT, sync);
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      window.removeEventListener(EVT, sync);
      obs.disconnect();
    };
  }, []);
  return resolved;
}

export function getAstryxThemeSlug(): ThemeSlug {
  try {
    const v = localStorage.getItem(SLUG_KEY);
    if (v && v in themes) return v as ThemeSlug;
  } catch { /* ignore */ }
  return defaultThemeSlug;
}

export function setAstryxThemeSlug(slug: ThemeSlug) {
  try { localStorage.setItem(SLUG_KEY, slug); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent(SLUG_EVT, { detail: slug }));
}

export function useAstryxThemeSlug(): ThemeSlug {
  const [slug, setSlug] = useState<ThemeSlug>(getAstryxThemeSlug);
  useEffect(() => {
    const on = () => setSlug(getAstryxThemeSlug());
    window.addEventListener(SLUG_EVT, on);
    return () => window.removeEventListener(SLUG_EVT, on);
  }, []);
  return slug;
}
