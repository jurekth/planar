import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { PricingPage } from "@/features/landing/pages/pricing-page";

export const Route = createFileRoute("/pricing")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: PricingRoute,
});

function PricingRoute() {
  const { signedIn } = Route.useRouteContext();
  return <PricingPage signedIn={signedIn} />;
}
