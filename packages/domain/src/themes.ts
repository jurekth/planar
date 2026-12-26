import { z } from "zod";

/** Built-in themes included with every account. */
export const freeThemes = ["light", "dark"] as const;
/** Additional themes unlocked with Optional Extras. */
export const paidThemes = ["oled", "paper", "midnight", "forest"] as const;
export const themes = [...freeThemes, ...paidThemes] as const;

export const themeId = z.enum(themes);
export type ThemeId = z.infer<typeof themeId>;
export const defaultTheme: ThemeId = "dark";
export type ColorScheme = "light" | "dark";

/** Annual price of Optional Extras, in US dollars. */
export const extrasPriceAnnual = 25;

export type ThemeOption = {
  id: ThemeId;
  label: string;
  scheme: ColorScheme;
  paid: boolean;
};

export const themeOptions: readonly ThemeOption[] = [
  {
    id: "light",
    label: "Light",
    scheme: "light",
    paid: false,
  },
  {
    id: "dark",
    label: "Dark",
    scheme: "dark",
    paid: false,
  },
  {
    id: "oled",
    label: "OLED",
    scheme: "dark",
    paid: true,
  },
  {
    id: "paper",
    label: "Paper",
    scheme: "light",
    paid: true,
  },
  {
    id: "midnight",
    label: "Midnight",
    scheme: "dark",
    paid: true,
  },
  {
    id: "forest",
    label: "Forest",
    scheme: "dark",
    paid: true,
  },
];

const optionById = new Map<ThemeId, ThemeOption>(
  themeOptions.map((option) => [option.id, option]),
);

export const isThemeId = (value: string | null | undefined): value is ThemeId =>
  typeof value === "string" && optionById.has(value as ThemeId);

export const themeOption = (id: ThemeId): ThemeOption => optionById.get(id)!;

export const isPaidTheme = (id: ThemeId): boolean => themeOption(id).paid;

export const themeColorScheme = (id: ThemeId): ColorScheme =>
  themeOption(id).scheme;

/** Falls back to the matching free base theme when Extras are not active. */
export const resolveTheme = (id: ThemeId, hasExtras: boolean): ThemeId =>
  !isPaidTheme(id) || hasExtras ? id : themeColorScheme(id);

/** Stored subscription state on the workspace. Null means the free plan. */
export const subscription = z.object({
  status: z.enum(["active", "canceled"]),
  /** When the current annual period renews or ends. */
  renewsAt: z.iso.datetime(),
  provider: z.enum(["stripe", "local"]),
  customerId: z.string().nullable(),
  subscriptionId: z.string().nullable(),
});
export type Subscription = z.infer<typeof subscription>;

/** Whether Optional Extras are active right now, including through a canceled period's end. */
export function hasActiveExtras(
  sub: Subscription | null | undefined,
  now = Date.now(),
): boolean {
  if (!sub) return false;
  const ends = Date.parse(sub.renewsAt);
  return Number.isFinite(ends) && ends > now;
}

export const billingStatus = z.object({
  plan: z.enum(["free", "extras"]),
  active: z.boolean(),
  canceled: z.boolean(),
  renewsAt: z.iso.datetime().nullable(),
  provider: z.enum(["stripe", "local", "unavailable"]),
  priceAnnual: z.int().positive(),
});
export type BillingStatus = z.infer<typeof billingStatus>;
