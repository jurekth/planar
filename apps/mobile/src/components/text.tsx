import type { ComponentProps } from "react";
import { Text as NativeText, type TextStyle } from "react-native";
import { useTheme } from "../lib/theme";

const sizes = {
  micro: { fontSize: 11.5, lineHeight: 16, letterSpacing: 0 },
  mini: { fontSize: 12.5, lineHeight: 18, letterSpacing: 0 },
  small: { fontSize: 14.5, lineHeight: 21, letterSpacing: -0.1 },
  body: { fontSize: 15.5, lineHeight: 23, letterSpacing: -0.15 },
  section: { fontSize: 17.5, lineHeight: 24, letterSpacing: -0.3 },
  title: { fontSize: 20, lineHeight: 26, letterSpacing: -0.4 },
  headline: { fontSize: 25, lineHeight: 32, letterSpacing: -0.7 },
  hero: { fontSize: 42, lineHeight: 50, letterSpacing: -1.8 },
} satisfies Record<string, TextStyle>;
/** The web app's typeface. Android needs a family for each weight. */
export const fonts = {
  normal: "Inter",
  medium: "InterMedium",
  semibold: "InterSemibold",
} as const;

/** All text in the app, on one scale of sizes and weights. */
export function Text({
  size = "small",
  weight = "normal",
  tone = "foreground",
  color,
  align,
  style,
  ...props
}: ComponentProps<typeof NativeText> & {
  size?: keyof typeof sizes;
  weight?: keyof typeof fonts;
  tone?: "foreground" | "muted" | "danger" | "onPrimary";
  /** A color outside the tones, such as a measure's. */
  color?: string;
  align?: TextStyle["textAlign"];
}) {
  const theme = useTheme();
  return (
    <NativeText
      {...props}
      style={[
        sizes[size],
        {
          color: color ?? theme[tone],
          fontFamily: fonts[weight],
          textAlign: align,
        },
        style,
      ]}
    />
  );
}

/** Names a screen's section, or a card. */
export function Heading({
  size = "section",
  weight = "semibold",
  ...props
}: ComponentProps<typeof Text>) {
  return (
    <Text accessibilityRole="header" size={size} weight={weight} {...props} />
  );
}
