import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { StarsHero } from "@/features/landing/stars-hero";
import { LandingPage } from "@/features/landing/landing-page";

export const Route = createFileRoute("/71")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: LandingRoute,
});
function LandingRoute() {
  const { signedIn } = Route.useRouteContext();
  return <LandingPage signedIn={signedIn} hero={StarsHero} />;
}
