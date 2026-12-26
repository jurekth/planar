import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { TermsPage } from "@/features/landing/pages/terms-page";

export const Route = createFileRoute("/terms")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: TermsRoute,
});

function TermsRoute() {
  const { signedIn } = Route.useRouteContext();
  return <TermsPage signedIn={signedIn} />;
}
