import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { authClient } from "@/lib/auth-client";
import { clearAccountData, sessionQueryKey } from "@/lib/session-cache";
import { notifyAccountChange } from "./session";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";

const schema = z.object({
  name: z.string(),
  email: z.email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .max(128, "Use no more than 128 characters"),
});
type Values = z.infer<typeof schema>;

export function LoginForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  return (
    <EmailForm
      key={mode}
      mode={mode}
      switchMode={() => setMode(mode === "signin" ? "signup" : "signin")}
    />
  );
}
function EmailForm({
  mode,
  switchMode,
}: {
  mode: "signin" | "signup";
  switchMode: () => void;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();
  const [error, setError] = useState("");
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "" },
  });
  const signup = mode === "signup";
  const onSubmit = form.handleSubmit(async (values) => {
    setError("");
    if (signup && values.name.trim().length < 2) {
      form.setError("name", { message: "Use at least 2 characters" });
      return;
    }
    try {
      const result = signup
        ? await authClient.signUp.email({ ...values, name: values.name.trim() })
        : await authClient.signIn.email({
            email: values.email,
            password: values.password,
          });
      if (result.error) {
        setError(result.error.message ?? "Couldn't sign in. Please try again.");
        return;
      }
      await clearAccountData(queryClient);
      queryClient.removeQueries({ queryKey: sessionQueryKey });
      notifyAccountChange();
      await router.invalidate();
      await navigate({
        to: "/attention",
        search: { mock: undefined, preview: undefined },
      });
    } catch {
      setError("Couldn't reach Ayumi. Check your connection and try again.");
    }
  });
  return (
    <main className="auth-screen">
      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-brand">Ayumi</div>
        <h1 id="auth-title">
          {signup ? "Create your account" : "Sign in to Ayumi"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Direct work, make decisions and review changes.
        </p>
        <form onSubmit={onSubmit} className="space-y-4 mt-6">
          {signup && (
            <div>
              <label htmlFor="name">Name</label>
              <Input
                id="name"
                autoComplete="name"
                autoFocus
                {...form.register("name")}
                aria-invalid={!!form.formState.errors.name}
                aria-describedby="name-error"
              />
              <p id="name-error" className="form-error">
                {form.formState.errors.name?.message}
              </p>
            </div>
          )}
          <div>
            <label htmlFor="email">Email</label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              autoFocus={!signup}
              {...form.register("email")}
              aria-invalid={!!form.formState.errors.email}
              aria-describedby="email-error"
            />
            <p id="email-error" className="form-error">
              {form.formState.errors.email?.message}
            </p>
          </div>
          <div>
            <label htmlFor="password">Password</label>
            <Input
              id="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              {...form.register("password")}
              aria-invalid={!!form.formState.errors.password}
              aria-describedby="password-error"
            />
            <p id="password-error" className="form-error">
              {form.formState.errors.password?.message}
            </p>
          </div>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <Button
            type="submit"
            className="w-full"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting
              ? "Please wait…"
              : signup
                ? "Create account"
                : "Sign in"}
          </Button>
        </form>
        <Button
          variant="link"
          className="mt-4"
          disabled={form.formState.isSubmitting}
          onClick={switchMode}
        >
          {signup ? "Already have an account? Sign in" : "Create an account"}
        </Button>
      </section>
    </main>
  );
}
