// Loaded first so Tailwind declares the cascade layer order before any feature stylesheet
// that uses `@layer components` (feature CSS imported earlier would reorder the layers).
import "./index.css";
// Shared by the pages, so loaded before any page's own styles.
import "./components/date-picker.css";
import "./features/dashboard/dashboard.css";
import "./features/wellness/wellness.css";
import "./lib/platform";
import { SessionSync } from "@/features/auth";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { PageLoading } from "./components/page-state";
import { applyTheme } from "./lib/theme";

applyTheme();

const queryClient = new QueryClient();
const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  defaultPendingMs: 250,
  defaultPendingComponent: PageLoading,
});

const refreshRoutes = () => router.invalidate();

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SessionSync queryClient={queryClient} refreshRoutes={refreshRoutes} />
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
