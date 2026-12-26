import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { MobilePage } from "@/features/landing/pages/mobile-page";

export const Route = createFileRoute("/mobile")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: MobileRoute,
});

function MobileRoute() {
  const { signedIn } = Route.useRouteContext();
  return <MobilePage signedIn={signedIn} />;
}
