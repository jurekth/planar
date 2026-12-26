import { createFileRoute } from "@tanstack/react-router";
import { getCachedSession } from "@/features/auth";
import { ContactPage } from "@/features/landing/pages/contact-page";

export const Route = createFileRoute("/contact")({
  beforeLoad: async ({ context }) => ({
    signedIn: !!(await getCachedSession(context.queryClient)),
  }),
  component: ContactRoute,
});

function ContactRoute() {
  const { signedIn } = Route.useRouteContext();
  return <ContactPage signedIn={signedIn} />;
}
