import {
  defaultTheme,
  isThemeId,
  resolveTheme,
  themeColorScheme,
  type ThemeId,
} from "@newfront/domain";
import { useSyncExternalStore } from "react";

export type Theme = ThemeId;

/** Holds the active theme locally so the first paint never flashes. */
const key = "planar-chosen-theme";
const listeners = new Set<() => void>();

function readTheme(): Theme {
  const stored = localStorage.getItem(key);
  return isThemeId(stored) ? stored : defaultTheme;
}

/** Shows the theme on the page, which index.html starts in dark. */
export function applyTheme() {
  const theme = readTheme();
  const root = document.documentElement;
  root.classList.toggle("dark", themeColorScheme(theme) === "dark");
  root.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')!
    .setAttribute(
      "content",
      getComputedStyle(root).getPropertyValue("--background").trim(),
    );
}

export function chooseTheme(theme: Theme) {
  localStorage.setItem(key, theme);
  applyTheme();
  for (const listener of listeners) listener();
}

/** Drops any paid theme when leaving a signed-in session. */
export function clearPaidTheme() {
  const current = readTheme();
  const safe = resolveTheme(current, false);
  if (safe !== current) chooseTheme(safe);
}

export const useTheme = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, readTheme);
