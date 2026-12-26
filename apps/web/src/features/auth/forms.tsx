import { Form } from "@newfront/ui/components/primitives";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { credentials, type Credentials } from "@newfront/domain";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { authClient } from "@/lib/auth-client";
import { clearAccountData, sessionQueryKey } from "@/lib/session-cache";
import { notifyAccountChange } from "./session";
import { PlanarMark } from "@/components/planar-mark";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";

export function LoginForm({ mode }: { mode: "signin" | "signup" }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();
  const [error, setError] = useState("");
  const form = useForm<Credentials>({
    resolver: zodResolver(credentials[mode]),
    defaultValues: { name: "", email: "", password: "" },
  });
  const signup = mode === "signup";
  const onSubmit = form.handleSubmit(async (values) => {
    setError("");
    try {
      const result = signup
        ? await authClient.signUp.email(values)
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
        to: "/dashboard",
      });
    } catch {
      setError("Couldn't reach Planar. Check your connection and try again.");
    }
  });
  return (
    <main className="auth-screen">
      <section className="auth-panel" aria-labelledby="auth-title">
        <Link to="/" className="auth-mark" aria-label="Planar home page">
          <PlanarMark size={40} />
        </Link>
        <h1 id="auth-title">
          {signup ? "Create your account" : "Sign in to Planar"}
        </h1>
        <Form onSubmit={onSubmit} className="space-y-4 mt-6">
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
        </Form>
        <Button
          variant="link"
          className="mt-4"
          disabled={form.formState.isSubmitting}
          onClick={() =>
            void navigate({
              to: "/login",
              search: signup ? {} : { mode: "signup" },
            })
          }
        >
          {signup ? "Already have an account? Sign in" : "Create an account"}
        </Button>
        <p className="auth-legal">
          {signup
            ? "By creating an account you agree to our "
            : "Private by design. Read our "}
          <Link to="/terms">Terms</Link> and{" "}
          <Link to="/privacy">Privacy policy</Link>.
        </p>
      </section>
    </main>
  );
}
