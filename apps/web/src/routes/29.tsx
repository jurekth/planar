import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { VendingHero } from "@/features/landing/vending-hero";
import { LandingPage } from "@/features/landing/landing-page";

export const Route = createFileRoute("/29")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: LandingRoute,
});
function LandingRoute() {
  const { signedIn } = Route.useRouteContext();
  return <LandingPage signedIn={signedIn} hero={VendingHero} />;
}
