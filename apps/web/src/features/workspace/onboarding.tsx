import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateWorkspaceSchema } from "@newfront/domain";
import { orpc } from "@/utils/orpc";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { SignOutButton, notifyAccountChange } from "@/features/auth";

export function Onboarding({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const retry = useRef<{
    organisationName: string;
    teamName: string;
    idempotencyKey: string;
  } | null>(null);
  const [error, setError] = useState("");
  const mutation = useMutation({
    ...orpc.workspaces.create.mutationOptions(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["account", userId] });
      notifyAccountChange();
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    const names = {
      organisationName: String(data.get("organisationName") ?? "").trim(),
      teamName: String(data.get("teamName") ?? "").trim(),
    };
    if (
      !retry.current ||
      retry.current.organisationName !== names.organisationName ||
      retry.current.teamName !== names.teamName
    )
      retry.current = { ...names, idempotencyKey: crypto.randomUUID() };
    const parsed = CreateWorkspaceSchema.safeParse(retry.current);
    if (!parsed.success) {
      setError(
        "Use an organisation and team name between 1 and 100 characters.",
      );
      return;
    }
    mutation.mutate(parsed.data);
  }
  return (
    <main className="auth-screen">
      <section className="auth-panel">
        <div className="auth-brand">Ayumi</div>
        <h1>Create your workspace</h1>
        <p className="text-sm text-muted-foreground">
          Give your organisation and first team a name.
        </p>
        <form onSubmit={submit} className="space-y-4 mt-6">
          <div>
            <label htmlFor="organisationName">Organisation</label>
            <Input
              id="organisationName"
              name="organisationName"
              required
              maxLength={100}
              autoFocus
              disabled={mutation.isPending}
            />
          </div>
          <div>
            <label htmlFor="teamName">First team</label>
            <Input
              id="teamName"
              name="teamName"
              required
              maxLength={100}
              disabled={mutation.isPending}
            />
          </div>
          {(error || mutation.isError) && (
            <p role="alert" className="form-error">
              {error ||
                "Couldn't create your workspace. Please try again with these names, or reload to check whether it was created."}
            </p>
          )}
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Creating workspace…" : "Create workspace"}
          </Button>
        </form>
        <div className="mt-4">
          <SignOutButton />
        </div>
      </section>
    </main>
  );
}
