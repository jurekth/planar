import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { FaqPage } from "@/features/landing/pages/faq-page";

export const Route = createFileRoute("/faq")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: FaqRoute,
});

function FaqRoute() {
  const { signedIn } = Route.useRouteContext();
  return <FaqPage signedIn={signedIn} />;
}
