import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { PulseHero } from "@/features/landing/pulse-hero";
import { LandingPage } from "@/features/landing/landing-page";

export const Route = createFileRoute("/53")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: LandingRoute,
});
function LandingRoute() {
  const { signedIn } = Route.useRouteContext();
  return <LandingPage signedIn={signedIn} hero={PulseHero} />;
}
