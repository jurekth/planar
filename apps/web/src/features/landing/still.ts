/** Whether the visitor asked for less motion, so nothing should move by itself. */
export const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  document.documentElement.hasAttribute("data-reduced-motion");
