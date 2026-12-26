import { createFileRoute, redirect } from "@tanstack/react-router";
import { getCachedSession, AuthenticatedLayout } from "@/features/auth";
import { googleReturn } from "@/features/wellness/health-source";

export const Route = createFileRoute("/_authenticated")({
  validateSearch: googleReturn,
  beforeLoad: async ({ context }) => {
    const session = await getCachedSession(context.queryClient);
    if (!session) throw redirect({ to: "/login" });
    return { session };
  },
  component: AuthenticatedLayout,
});
