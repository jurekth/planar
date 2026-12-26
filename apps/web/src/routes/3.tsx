import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { BriefingHero } from "@/features/landing/briefing-hero";
import { LandingPage } from "@/features/landing/landing-page";

export const Route = createFileRoute("/3")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: LandingRoute,
});
function LandingRoute() {
  const { signedIn } = Route.useRouteContext();
  return <LandingPage signedIn={signedIn} hero={BriefingHero} />;
}
