import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { FeaturesPage } from "@/features/landing/pages/features-page";

export const Route = createFileRoute("/features")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: FeaturesRoute,
});

function FeaturesRoute() {
  const { signedIn } = Route.useRouteContext();
  return <FeaturesPage signedIn={signedIn} />;
}
