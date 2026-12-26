import { createFileRoute, redirect } from "@tanstack/react-router";
import { LoginForm, getCachedSession } from "@/features/auth";
export const Route = createFileRoute("/login")({
  validateSearch: (search): { mode?: "signup" } =>
    search.mode === "signup" ? { mode: "signup" } : {},
  beforeLoad: async ({ context }) => {
    if (await getCachedSession(context.queryClient))
      throw redirect({ to: "/dashboard" });
  },
  component: LoginRoute,
});
function LoginRoute() {
  const { mode = "signin" } = Route.useSearch();
  return <LoginForm key={mode} mode={mode} />;
}
