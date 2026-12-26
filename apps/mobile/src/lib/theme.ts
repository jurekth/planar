import {
  defaultTheme,
  isThemeId,
  resolveTheme,
  themeColorScheme,
  type ItemColor,
  type ThemeId,
} from "@newfront/domain";
import type { Series } from "@newfront/data/vitals";
import Storage from "expo-sqlite/kv-store";
import { useSyncExternalStore } from "react";
import { Appearance } from "react-native";

/** The web app's tokens, from `tokens.css` and `palette.css`, as plain colors. */
const light = {
  background: "#ffffff",
  foreground: "#1c1c1e",
  muted: "#656568",
  card: "#f5f5f7",
  border: "#e9e9ea",
  popover: "#ffffff",
  control: "#f1f1f2",
  pressed: "#e5e5e6",
  thumb: "#ffffff",
  empty: "#f3f3f4",
  handle: "#cfcfd0",
  primary: "#202021",
  onPrimary: "#ffffff",
  danger: "#c31930",
  overlay: "rgba(0, 0, 0, 0.25)",
  hues: {
    blue: "#246ff5",
    teal: "#009a9a",
    green: "#14994f",
    yellow: "#dfa800",
    orange: "#ef681d",
    pink: "#e2407f",
    purple: "#7c4ae8",
    gray: "#6b6f76",
  } satisfies Record<ItemColor, string>,
  series: {
    recovery: "#00a385",
    restingHeartRate: "#dc2f3c",
    hrv: "#00a385",
    activityScore: "#ef681d",
    strain: "#ef681d",
    stress: "#ef681d",
    steps: "#ef681d",
    activeMinutes: "#ef681d",
    sleepScore: "#7c4ae8",
    nutritionScore: "#5f9410",
    nutritionFair: "#b89000",
    nutritionLow: "#d9780a",
    sleepMinutes: "#7c4ae8",
    bedtimeMinutes: "#7c4ae8",
    efficiency: "#7c4ae8",
    deepMinutes: "#4c1fb8",
    remMinutes: "#9b5cf0",
    lightMinutes: "#cbb5fa",
    awakeMinutes: "#707580",
    habit: "#14994f",
    neutral: "#707580",
    biologicalAge: "#246ff5",
    body: "#0b7f9e",
    energy: "#0b8fb3",
    mood: "#e2527f",
    protein: "#7145e9",
    carbs: "#e73392",
    fat: "#fa6145",
    footSports: "#ef681d",
    glideSports: "#1a9fc4",
    powerSports: "#6a35dc",
    playSports: "#d6408f",
    inRange: "#08a357",
    outsideRange: "#d47b00",
  } satisfies Record<Series, string>,
};
const dark: typeof light = {
  background: "#202121",
  foreground: "#d8d8d8",
  muted: "#a5a6a8",
  card: "#272829",
  border: "#343537",
  popover: "#303032",
  control: "#3b3c3f",
  pressed: "#464749",
  thumb: "#58595c",
  empty: "#2c2d2e",
  handle: "#4b4c4e",
  primary: "#e6e6e6",
  onPrimary: "#1c1c1c",
  danger: "#e68a91",
  overlay: "rgba(0, 0, 0, 0.4)",
  hues: {
    blue: "#619fff",
    teal: "#2cc8c4",
    green: "#45cf83",
    yellow: "#f2c43a",
    orange: "#ff914c",
    pink: "#ff7bab",
    purple: "#a98bff",
    gray: "#a0a4ac",
  },
  series: {
    recovery: "#24cfad",
    restingHeartRate: "#ff5f66",
    hrv: "#24cfad",
    activityScore: "#ff914c",
    strain: "#ff914c",
    stress: "#ff914c",
    steps: "#ff914c",
    activeMinutes: "#ff914c",
    sleepScore: "#a98bff",
    nutritionScore: "#a5d64c",
    nutritionFair: "#edcb3e",
    nutritionLow: "#f7a035",
    sleepMinutes: "#a98bff",
    bedtimeMinutes: "#a98bff",
    efficiency: "#a98bff",
    deepMinutes: "#6d45e8",
    remMinutes: "#a97bff",
    lightMinutes: "#5d5286",
    awakeMinutes: "#707580",
    habit: "#45cf83",
    neutral: "#a5aab4",
    biologicalAge: "#619fff",
    body: "#5cb8d6",
    energy: "#3cc3e2",
    mood: "#ff86a6",
    protein: "#a78aff",
    carbs: "#ff67b6",
    fat: "#ff886a",
    footSports: "#ec7430",
    glideSports: "#22a9c8",
    powerSports: "#8b66f0",
    playSports: "#ea6aa3",
    inRange: "#40d888",
    outsideRange: "#ffb620",
  },
};
const oled: typeof light = {
  ...dark,
  background: "#000000",
  foreground: "#f2f2f5",
  muted: "#9696a0",
  card: "#0c0c0e",
  border: "#1f1f24",
  popover: "#141418",
  control: "#18181d",
  pressed: "#25252e",
  thumb: "#303038",
  empty: "#101014",
  handle: "#34343e",
  primary: "#ffffff",
  onPrimary: "#000000",
  overlay: "rgba(0, 0, 0, 0.65)",
};
const paper: typeof light = {
  ...light,
  background: "#faf7f0",
  foreground: "#221e18",
  muted: "#6e6659",
  card: "#f2ede1",
  border: "#e3dbca",
  popover: "#fbf8f2",
  control: "#eae3d4",
  pressed: "#ddd4c0",
  thumb: "#fbf8f2",
  empty: "#ede7d9",
  handle: "#c4b9a3",
  primary: "#2a241c",
  onPrimary: "#faf7f0",
};
const midnight: typeof light = {
  ...dark,
  background: "#0d1320",
  foreground: "#e2e8f4",
  muted: "#8f9fb9",
  card: "#141c2d",
  border: "#202d45",
  popover: "#1a2438",
  control: "#1d283f",
  pressed: "#283859",
  thumb: "#2f4062",
  empty: "#111827",
  handle: "#34476b",
  primary: "#eef3fc",
  onPrimary: "#0d1320",
};
const forest: typeof light = {
  ...dark,
  background: "#0f1613",
  foreground: "#e1eae4",
  muted: "#8ea396",
  card: "#16201b",
  border: "#223129",
  popover: "#1c2822",
  control: "#1f2d26",
  pressed: "#2a3e34",
  thumb: "#31473b",
  empty: "#131c18",
  handle: "#385043",
  primary: "#ebf3ee",
  onPrimary: "#0f1613",
};

const palettes: Record<ThemeId, typeof light> = {
  light,
  dark,
  oled,
  paper,
  midnight,
  forest,
};

/** Holds the active theme locally so the first paint never flashes. */
const key = "planar-chosen-theme";
const listeners = new Set<() => void>();

function readTheme(): ThemeId {
  const stored = Storage.getItemSync(key);
  return isThemeId(stored) ? stored : defaultTheme;
}

/** Shows the chosen theme everywhere, including what the system draws for the app. */
export function applyTheme() {
  Appearance.setColorScheme(themeColorScheme(readTheme()));
}

export function chooseTheme(theme: ThemeId) {
  Storage.setItemSync(key, theme);
  applyTheme();
  for (const listener of listeners) listener();
}

export function clearPaidTheme() {
  const current = readTheme();
  const safe = resolveTheme(current, false);
  if (safe !== current) chooseTheme(safe);
}

export const useThemeName = (): ThemeId =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, readTheme);

export const useTheme = () => palettes[useThemeName()];

/** How strongly a color shows for each entry level, where 0 is no entry. */
export const strengths = [0, 0.28, 0.48, 0.65, 0.83, 1];
/** A color at part strength, as `#rrggbbaa`. */
export const faded = (color: string, strength: number) =>
  color +
  Math.round(strength * 255)
    .toString(16)
    .padStart(2, "0");
