import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { LandingPage } from "@/features/landing/landing-page";
import { LettersHero } from "@/features/landing/letters-hero";

export const Route = createFileRoute("/")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: LandingRoute,
});

function LandingRoute() {
  const { signedIn } = Route.useRouteContext();
  return <LandingPage signedIn={signedIn} hero={LettersHero} />;
}
