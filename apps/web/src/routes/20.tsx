import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { LettersPage } from "@/features/landing/letters-page";

export const Route = createFileRoute("/20")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: LandingRoute,
});
function LandingRoute() {
  const { signedIn } = Route.useRouteContext();
  return <LettersPage signedIn={signedIn} />;
}
