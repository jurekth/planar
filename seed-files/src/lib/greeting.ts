export function greet(name: string, locale: "en" | "de" = "en"): string {
  const greeting = locale === "de" ? "Hallo" : "Hello";
  return `${greeting}, ${name}!`;
}
