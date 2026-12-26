import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { TenHero } from "@/features/landing/ten-hero";
import { LandingPage } from "@/features/landing/landing-page";

export const Route = createFileRoute("/54")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: LandingRoute,
});
function LandingRoute() {
  const { signedIn } = Route.useRouteContext();
  return <LandingPage signedIn={signedIn} hero={TenHero} />;
}
