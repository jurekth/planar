import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { PlusIcon, RepositoriesIcon } from "@newfront/ui/components/icons";
import { CreateRepositorySchema } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogForm,
} from "@newfront/ui/components/dialog";
import { EmptyState } from "@newfront/ui/components/presentation";
import { ViewHeader, ListToolbar } from "@/components/view-layout";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { useProductWorkspace } from "@/features/workspace";
import { client } from "@/utils/orpc";
import { useOverview, useCommand } from "./data";
import { CommandError } from "./shared";

export function RepositoriesPage() {
  const query = useOverview(),
    command = useCommand(),
    { workspace } = useProductWorkspace();
  const [create, setCreate] = useState(false),
    [search, setSearch] = useState("");
  if (query.isPending) return <PageLoading label="Loading repositories" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const sources = query.data.repositories.filter((source) =>
      `${source.name} ${source.description}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    ),
    canWrite = workspace.role !== "viewer";
  return (
    <section>
      <ViewHeader
        title="Repositories"
        subtitle={query.data.repositories.length}
        actions={
          canWrite && (
            <Button onClick={() => setCreate(true)}>
              <PlusIcon size={14} />
              Add repository
            </Button>
          )
        }
      />
      <ListToolbar
        search={search}
        onSearch={setSearch}
        searchLabel="Filter repositories"
      />
      <CommandError error={command.error} />
      {!!sources.length && (
        <div className="repo-list">
          <div className="repo-columns" aria-hidden="true">
            <span>Name</span>
            <span>Status</span>
            <span>Added</span>
            <span />
          </div>
          {sources.map((source) => {
            const ready = source.initialization.status === "applied";
            return (
              <div className="ui-row repo-row" key={source.id}>
                <div className="repo-name">
                  <RepositoriesIcon size={16} />
                  <div>
                    <Link
                      className="resource-name"
                      to="/repository/$repoId"
                      params={{ repoId: source.id }}
                      search={{ path: "", file: false }}
                    >
                      {source.name}
                    </Link>
                    {source.description && (
                      <span className="product-note">{source.description}</span>
                    )}
                  </div>
                </div>
                <span className="repo-status">
                  {source.setupError
                    ? "Setup failed"
                    : ready
                      ? "Available"
                      : "Setting up"}
                  {canWrite && !ready && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={command.pending}
                      onClick={() =>
                        void command.run(`setup:${source.id}`, () =>
                          client.repositories.setup({ repoId: source.id }),
                        )
                      }
                    >
                      Retry
                    </Button>
                  )}
                </span>
                <time
                  className="resource-date"
                  dateTime={new Date(source.createdAt).toISOString()}
                  title={new Date(source.createdAt).toLocaleString()}
                >
                  {new Date(source.createdAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })}
                </time>
                <span />
                {source.setupError && (
                  <p className="form-error repo-error" role="alert">
                    {source.setupError}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
      {!sources.length && (
        <EmptyState
          icon={<RepositoriesIcon size={28} />}
          title={search ? "No matching repositories" : "No repositories"}
          action={
            search ? (
              <Button variant="secondary" onClick={() => setSearch("")}>
                Clear filter
              </Button>
            ) : undefined
          }
        />
      )}
      {create && <CreateSource onClose={() => setCreate(false)} />}
    </section>
  );
}
function CreateSource({ onClose }: { onClose: () => void }) {
  const { workspace } = useProductWorkspace(),
    command = useCommand();
  const [name, setName] = useState(""),
    [description, setDescription] = useState(""),
    [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = CreateRepositorySchema.safeParse({
      organisationId: workspace.organisation.id,
      name,
      description,
      idempotencyKey: crypto.randomUUID(),
    });
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ?? "Check the repository details.",
      );
      return;
    }
    const source = await command.run(
      JSON.stringify({ name, description }),
      (idempotencyKey) =>
        client.repositories.create({ ...parsed.data, idempotencyKey }),
    );
    if (source) onClose();
  }
  return (
    <Dialog
      variant="compose"
      context="Workspace"
      title="Add repository"
      onClose={onClose}
    >
      <DialogForm onSubmit={submit}>
        <DialogBody>
          <Input
            variant="title"
            data-autofocus
            required
            maxLength={100}
            aria-label="Repository name"
            placeholder="Repository name"
            value={name}
            disabled={command.pending}
            onChange={(e) => setName(e.target.value)}
          />
          <Textarea
            variant="plain"
            maxLength={2000}
            aria-label="Description"
            placeholder="Add description…"
            value={description}
            disabled={command.pending}
            onChange={(e) => setDescription(e.target.value)}
          />
          <CommandError error={error || command.error} />
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={command.pending}>
            {command.pending ? "Setting up…" : "Add repository"}
          </Button>
        </DialogFooter>
      </DialogForm>
    </Dialog>
  );
}
