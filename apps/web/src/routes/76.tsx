import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { EatHero } from "@/features/landing/eat-hero";
import { LandingPage } from "@/features/landing/landing-page";

export const Route = createFileRoute("/76")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: LandingRoute,
});
function LandingRoute() {
  const { signedIn } = Route.useRouteContext();
  return <LandingPage signedIn={signedIn} hero={EatHero} />;
}
