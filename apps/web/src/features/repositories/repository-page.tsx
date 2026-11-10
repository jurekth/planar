import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ORPCError } from "@orpc/client";
import { Code2, Plus } from "lucide-react";
import { CreateRepositorySchema, canWriteRepository } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Dialog } from "@newfront/ui/components/dialog";
import { Select } from "@newfront/ui/components/select";
import { client, orpc } from "@/utils/orpc";
import { sessionQueryKey } from "@/lib/session-cache";
import { useProductWorkspace } from "@/features/workspace";
import { useMockMode } from "@/mocks/mode";
import { PageLoading, PageState, QueryFailure } from "@/components/page-state";
import {
  GroupHeading,
  ListToolbar,
  ViewHeader,
} from "@/components/view-layout";
import type { CreateRepository, TeamId } from "@newfront/domain";

function failureMessage(error: Error) {
  if (error instanceof ORPCError && error.code === "CONFLICT")
    return "This repository name is unavailable, or the retry key belongs to another request.";
  if (error instanceof ORPCError && error.code === "FORBIDDEN")
    return "You don't have permission to create or set up repositories for this team.";
  if (error instanceof ORPCError && error.code === "STORAGE_UNAVAILABLE")
    return "Repository setup is pending. Close this dialog and retry setup from the list.";
  return "Couldn't confirm repository setup. Check the list or retry this request.";
}
export function RepositoryPage() {
  const mock = useMockMode();
  const { workspace } = useProductWorkspace();
  if (mock)
    return (
      <PageState
        kind="empty"
        title="Repository creation is unavailable in sample views"
        description="Exit sample views to create a private repository in your workspace."
      />
    );
  return <RepositoryList key={workspace.organisation.id} />;
}
function RepositoryList() {
  const { identity, workspace, teamId } = useProductWorkspace();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const selectedTeam = workspace.teams.find((team) => team.id === teamId);
  const input = {
    organisationId: workspace.organisation.id,
    ...(selectedTeam ? { teamId: selectedTeam.id } : {}),
  };
  const options = orpc.repositories.list.queryOptions({ input });
  const prefix = ["account", identity.id, workspace.organisation.id] as const;
  const repositories = useQuery({
    ...options,
    queryKey: [...prefix, ...options.queryKey],
    retry: false,
    queryFn: async ({ signal }) => {
      const result = await client.repositories.list(input, { signal });
      if (result.identityId !== identity.id) {
        await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
        throw new Error("Your account changed. Please try again.");
      }
      return result;
    },
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: prefix });
  const creation = useMutation({
    ...orpc.repositories.create.mutationOptions(),
    onSuccess: () => setOpen(false),
    onSettled: refresh,
  });
  const retry = useMutation({
    ...orpc.repositories.retrySetup.mutationOptions(),
    onSettled: refresh,
  });
  const initialize = useMutation({
    ...orpc.repositories.initialize.mutationOptions(),
    onSettled: refresh,
  });
  const permission = !canWriteRepository(workspace.role)
    ? "Viewers cannot create repositories"
    : !workspace.teams.length
      ? "Join a team before creating a repository"
      : undefined;
  const rows =
    repositories.data?.items.filter((repo) =>
      `${repo.name} ${repo.description}`
        .toLowerCase()
        .includes(filter.toLowerCase()),
    ) ?? [];
  return (
    <section>
      <ViewHeader
        title="Repositories"
        subtitle="Private team repositories"
        actions={
          <Button
            disabled={!!permission || creation.isPending}
            title={
              permission ??
              (creation.isPending
                ? "Wait for the current setup request"
                : undefined)
            }
            onClick={() => {
              creation.reset();
              setOpen(true);
            }}
          >
            <Plus />
            {creation.isPending ? "Creating…" : "New repository"}
          </Button>
        }
      />
      <ListToolbar
        search={filter}
        onSearch={setFilter}
        searchLabel="Filter repositories"
      />
      {((!open && creation.error) || retry.error) && (
        <p role="alert" className="form-error px-6 py-3">
          {failureMessage((retry.error ?? creation.error)!)}
        </p>
      )}
      {initialize.error &&
        !repositories.data?.items.some(
          (repo) =>
            repo.id === initialize.variables?.repoId &&
            repo.initialization.status === "applied",
        ) && (
          <p role="alert" className="form-error px-6 py-3">
            Couldn't confirm repository initialisation. Check your team
            permission or retry to reconcile the same request.
          </p>
        )}
      {repositories.isPending ? (
        <PageLoading label="Loading repositories" />
      ) : repositories.isError ? (
        <QueryFailure
          error={repositories.error}
          onRetry={() => void repositories.refetch()}
        />
      ) : (
        <>
          <GroupHeading title="Repository / team" count={rows.length} />
          {!rows.length ? (
            <PageState
              kind="empty"
              title="No repositories in this view"
              description="Create a private repository for your team's work, or change the filter."
            />
          ) : (
            <ul aria-label="Repositories">
              {rows.map((repo) => (
                <li key={repo.id} className="data-row">
                  <Code2 className="size-4 text-muted-foreground" />
                  <div className="row-title min-w-0">
                    <Link
                      to="/repository/$repoId"
                      params={{ repoId: repo.id }}
                      search={{ path: "", file: false }}
                      className="font-medium hover:underline focus-visible:underline"
                    >
                      {repo.name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {repo.description}
                    </p>
                  </div>
                  <span className="row-meta">
                    {
                      workspace.teams.find((team) => team.id === repo.teamId)
                        ?.name
                    }
                  </span>
                  <span className="row-meta">
                    {repo.status === "ready" ? "Ready" : "Setup pending"}
                  </span>
                  {repo.status === "ready" && (
                    <span className="row-meta">
                      {repo.initialization.status === "applied"
                        ? "Bun / TypeScript"
                        : repo.initialization.status === "pending"
                          ? "Initialisation pending"
                          : repo.initialization.status === "conflict"
                            ? "Initialisation conflicted"
                            : "Empty repository"}
                    </span>
                  )}
                  {repo.status === "ready" &&
                    (repo.initialization.status === "empty" ||
                      repo.initialization.status === "pending") && (
                      <Button
                        variant="outline"
                        disabled={
                          !canWriteRepository(workspace.role) ||
                          initialize.isPending
                        }
                        title={
                          !canWriteRepository(workspace.role)
                            ? "Viewers cannot initialise repositories"
                            : undefined
                        }
                        onClick={() => initialize.mutate({ repoId: repo.id })}
                      >
                        {repo.initialization.status === "pending"
                          ? "Retry initialisation"
                          : "Initialise Bun project"}
                      </Button>
                    )}
                  {repo.initialization.status === "conflict" && (
                    <span className="row-meta">
                      Existing content was preserved
                    </span>
                  )}
                  {repo.status === "provisioning" && (
                    <Button
                      variant="outline"
                      disabled={
                        !canWriteRepository(workspace.role) || retry.isPending
                      }
                      title={
                        !canWriteRepository(workspace.role)
                          ? "Viewers cannot set up repositories"
                          : undefined
                      }
                      onClick={() => retry.mutate({ repoId: repo.id })}
                    >
                      Retry setup
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {open && (
        <RepositoryForm
          teams={workspace.teams}
          initialTeam={selectedTeam?.id}
          pending={creation.isPending}
          error={creation.error ? failureMessage(creation.error) : ""}
          onClose={() => setOpen(false)}
          onSubmit={(value) => creation.mutate(value)}
        />
      )}
    </section>
  );
}
function RepositoryForm({
  teams,
  initialTeam,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  teams: { id: TeamId; name: string }[];
  initialTeam?: TeamId;
  pending: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (input: CreateRepository) => void;
}) {
  const receipt = useRef<CreateRepository | null>(null);
  const [validation, setValidation] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidation("");
    const data = new FormData(event.currentTarget);
    const selected = teams.find((team) => team.id === data.get("teamId"));
    if (!selected) {
      setValidation("Choose an available team");
      return;
    }
    const request = {
      teamId: selected.id,
      name: String(data.get("name") ?? "").trim(),
      description: String(data.get("description") ?? "").trim(),
    };
    if (
      !receipt.current ||
      receipt.current.teamId !== request.teamId ||
      receipt.current.name !== request.name ||
      receipt.current.description !== request.description
    )
      receipt.current = { ...request, idempotencyKey: crypto.randomUUID() };
    const parsed = CreateRepositorySchema.safeParse(receipt.current);
    if (!parsed.success) {
      setValidation(
        parsed.error.issues[0]?.message ?? "Check the repository details",
      );
      return;
    }
    onSubmit(parsed.data);
  }
  return (
    <Dialog title="New repository" onClose={onClose}>
      <form onSubmit={submit} className="p-6 space-y-4">
        <div>
          <label htmlFor="repository-team" className="block mb-1 text-sm">
            Team
          </label>
          <Select
            id="repository-team"
            name="teamId"
            defaultValue={initialTeam ?? teams[0]?.id}
            disabled={pending}
            options={teams.map((team) => ({
              value: team.id,
              label: team.name,
            }))}
          />
        </div>
        <div>
          <label htmlFor="repository-name" className="block mb-1 text-sm">
            Name
          </label>
          <Input
            id="repository-name"
            name="name"
            maxLength={80}
            required
            data-autofocus
            disabled={pending}
            autoComplete="off"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Lowercase letters, numbers, dots, underscores and hyphens.
          </p>
        </div>
        <div>
          <label
            htmlFor="repository-description"
            className="block mb-1 text-sm"
          >
            Description
          </label>
          <Input
            id="repository-description"
            name="description"
            maxLength={2000}
            disabled={pending}
          />
        </div>
        {(validation || error) && (
          <p role="alert" className="form-error">
            {validation || error}
          </p>
        )}
        {pending && (
          <p role="status" className="text-sm text-muted-foreground">
            Setup continues if you close this dialog.
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Creating repository…" : "Create repository"}
        </Button>
      </form>
    </Dialog>
  );
}
