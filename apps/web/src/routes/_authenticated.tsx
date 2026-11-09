import { createFileRoute, redirect } from "@tanstack/react-router";
import { getCachedSession, AuthenticatedLayout } from "@/features/auth";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context }) => {
    const session = await getCachedSession(context.queryClient);
    if (!session) throw redirect({ to: "/login" });
    return { session };
  },
  component: AuthenticatedLayout,
});
