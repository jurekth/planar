import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { PrivacyPage } from "@/features/landing/pages/privacy-page";

export const Route = createFileRoute("/privacy")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: PrivacyRoute,
});

function PrivacyRoute() {
  const { signedIn } = Route.useRouteContext();
  return <PrivacyPage signedIn={signedIn} />;
}
