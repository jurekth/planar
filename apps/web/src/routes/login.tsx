import { createFileRoute, redirect } from "@tanstack/react-router";
import { LoginForm, getCachedSession } from "@/features/auth";
export const Route = createFileRoute("/login")({
  beforeLoad: async ({ context }) => {
    if (await getCachedSession(context.queryClient))
      throw redirect({ to: "/attention" });
  },
  component: LoginForm,
});
