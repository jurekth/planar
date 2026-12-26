import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { ChangelogPage } from "@/features/landing/pages/changelog-page";

export const Route = createFileRoute("/changelog")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: ChangelogRoute,
});

function ChangelogRoute() {
  const { signedIn } = Route.useRouteContext();
  return <ChangelogPage signedIn={signedIn} />;
}
