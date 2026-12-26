import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { BubblesHero } from "@/features/landing/bubbles-hero";
import { LandingPage } from "@/features/landing/landing-page";

export const Route = createFileRoute("/95")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: LandingRoute,
});
function LandingRoute() {
  const { signedIn } = Route.useRouteContext();
  return <LandingPage signedIn={signedIn} hero={BubblesHero} />;
}
