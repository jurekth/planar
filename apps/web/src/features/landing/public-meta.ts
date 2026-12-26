import { useEffect } from "react";

const defaultTitle = "Planar — Your whole life in one place";
const defaultDescription =
  "Planar keeps your calendar, todos, habits, sleep, workouts, meals and clinical results in one private place.";

/** Sets the browser tab title and meta description for a public page, and scrolls to top when opened without a hash. */
export function usePageMeta(title: string, description = defaultDescription) {
  useEffect(() => {
    document.title = title ? `${title} · Planar` : defaultTitle;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", description);
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [title, description]);
}
