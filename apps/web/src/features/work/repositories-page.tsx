import { EmptyState } from "@newfront/ui/components/presentation";
import { Form } from "@newfront/ui/components/primitives";
import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, Code2, ArrowUpRight } from "lucide-react";
import { CreateRepositorySchema } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import { Dialog } from "@newfront/ui/components/dialog";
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

        actions={
          canWrite && (
            <Button onClick={() => setCreate(true)}>
              <Plus size={16} />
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
      <div className="source-grid">
        {sources.map((source) => {
          const ready = source.initialization.status === "applied";
          return (
            <article className="product-panel source-card" key={source.id}>
              <div className="source-card-heading">
                <span className="source-mark">
                  <Code2 size={19} />
                </span>
                <div>
                  <h2>
                    <Link
                      to="/repository/$repoId"
                      params={{ repoId: source.id }}
                      search={{ path: "", file: false }}
                    >
                      {source.name}
                    </Link>
                  </h2>
                  <span className="product-status">
                    {source.setupError
                      ? "Setup failed"
                      : ready
                        ? "Available"
                        : "Setting up"}
                  </span>
                </div>
              </div>
              <p>{source.description || "Workspace source"}</p>
              {source.setupError && (
                <p className="form-error" role="alert">
                  {source.setupError}
                </p>
              )}
              <div className="product-actions">
                <Link
                  className="tab-pill"
                  to="/repository/$repoId"
                  params={{ repoId: source.id }}
                  search={{ path: "", file: false }}
                >
                  Browse repository <ArrowUpRight size={14} />
                </Link>
                {canWrite && !ready && (
                  <Button
                    variant="outline"
                    disabled={command.pending}
                    onClick={() =>
                      void command.run(`setup:${source.id}`, () =>
                        client.repositories.setup({ repoId: source.id }),
                      )
                    }
                  >
                    Retry setup
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {!sources.length && (
        <EmptyState
          icon={<Code2 size={28} />}
          title={search ? "No matching repositories" : "No repositories"}
          description="Add a repository to make it available across your workspace."
          action={
            canWrite ? (
              <Button variant="outline" onClick={() => setCreate(true)}>
                Add repository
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
      setError(parsed.error.issues[0]?.message ?? "Check the source details.");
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
    <Dialog title="Add repository" onClose={onClose} className="product-dialog">
      <Form onSubmit={submit} className="product-form">
        <label>
          Name
          <Input
            autoFocus
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="A name your agents can recognize"
          />
        </label>
        <label>
          Description
          <Textarea
            rows={3}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What does this source contain?"
          />
        </label>
        <p className="product-note">
          Creates a private Bun / TypeScript repository in this workspace. Any
          issue can use it alongside other repositories.
        </p>
        <CommandError error={error || command.error} />
        <Button type="submit" disabled={command.pending}>
          {command.pending ? "Setting up…" : "Add repository"}
        </Button>
      </Form>
    </Dialog>
  );
}
