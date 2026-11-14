import { definitionError } from "./validation";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CiCdDefinitionSchema,
  type CiCdConfiguration,
  type CiCdDefinition,
} from "@newfront/domain";
import {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogForm,
  DialogProperties,
} from "@newfront/ui/components/dialog";
import { RepositoriesIcon } from "@newfront/ui/components/icons";
import { ConfirmDialog } from "@newfront/ui/components/alert-dialog";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import { Select } from "@newfront/ui/components/select";
import { useProductWorkspace } from "@/features/workspace";
import { useCommand, useOverview } from "@/features/work/data";
import { CommandError } from "@/features/work/shared";
import { client } from "@/utils/orpc";

export function ConfigurationDialog({
  kind,
  item,
  onClose,
  onSaved,
}: {
  kind: CiCdDefinition["kind"];
  item?: CiCdConfiguration;
  onClose: () => void;
  onSaved: (item: CiCdConfiguration) => void;
}) {
  const [id] = useState(() => item?.id ?? crypto.randomUUID());
  const [stepId] = useState(() => crypto.randomUUID());
  const [firstCommand, setFirstCommand] = useState("");
  const [definition, setDefinition] = useState<CiCdDefinition>(
    item?.definition ??
      (kind === "environment"
        ? { kind, name: "", description: "" }
        : {
            kind,
            name: "",
            description: "",
            repositoryId: "" as Extract<
              CiCdDefinition,
              { kind: "pipeline" }
            >["repositoryId"],
            steps: [],
          }),
  );
  const [error, setError] = useState("");
  const command = useCommand(),
    repositories = useOverview(),
    { workspace } = useProductWorkspace();
  const repositoryList = repositories.data?.repositories ?? [];
  const unavailable =
    kind === "pipeline" &&
    (repositories.isPending || repositories.isError || !repositoryList.length);
  const readOnly = workspace.role === "viewer",
    busy = readOnly || command.pending;
  return (
    <Dialog
      variant="compose"
      context="CI/CD"
      title={`${item ? "Edit" : "New"} ${kind}`}
      onClose={onClose}
    >
      <DialogForm
        onSubmit={(event) => {
          event.preventDefault();
          // Persist a valid first step before opening the full pipeline editor.
          const initial =
            definition.kind === "pipeline"
              ? {
                  ...definition,
                  steps: [
                    {
                      id: stepId,
                      kind: "build" as const,
                      name: "Build",
                      command: firstCommand,
                      timeoutSeconds: 600,
                    },
                  ],
                }
              : definition;
          const parsed = CiCdDefinitionSchema.safeParse(initial);
          if (!parsed.success) {
            setError(definitionError(parsed.error));
            return;
          }
          void command
            .run(
              `cicd-save:${id}:${JSON.stringify(parsed.data)}`,
              (idempotencyKey) =>
                client.cicd.save({
                  organisationId: workspace.organisation.id,
                  id,
                  expectedRevision: item?.revision ?? 0,
                  definition: parsed.data,
                  idempotencyKey,
                }),
            )
            .then((saved) => {
              if (saved) onSaved(saved);
            });
        }}
      >
        <DialogBody>
          <Input
            variant="title"
            data-autofocus
            required
            disabled={busy}
            maxLength={120}
            aria-label={`${kind === "pipeline" ? "Pipeline" : "Environment"} name`}
            placeholder={`${kind === "pipeline" ? "Pipeline" : "Environment"} name`}
            value={definition.name}
            onChange={(e) =>
              setDefinition({ ...definition, name: e.target.value })
            }
          />
          <Textarea
            variant="plain"
            disabled={busy}
            maxLength={4000}
            aria-label="Description"
            placeholder="Add description…"
            value={definition.description}
            onChange={(e) =>
              setDefinition({ ...definition, description: e.target.value })
            }
          />
          {definition.kind === "pipeline" && !item && (
            <Input
              required
              disabled={busy}
              className="cicd-command"
              aria-label="Build command"
              placeholder="Build command, e.g. bun run build"
              maxLength={20000}
              spellCheck={false}
              value={firstCommand}
              onChange={(e) => setFirstCommand(e.target.value)}
            />
          )}
          <CommandError error={error || command.error} />
          {definition.kind === "pipeline" &&
            (repositories.isError ? (
              <div role="alert" className="form-error">
                Couldn’t load repositories.{" "}
                <Button
                  variant="link"
                  onClick={() => void repositories.refetch()}
                >
                  Retry
                </Button>
              </div>
            ) : (
              !repositories.isPending &&
              !repositoryList.length && (
                <p className="product-note">
                  Add a <Link to="/repositories">repository</Link> to create a
                  pipeline.
                </p>
              )
            ))}
        </DialogBody>
        {definition.kind === "pipeline" && (
          <DialogProperties>
            <Select
              variant="pill"
              aria-label="Repository"
              placeholder="Repository"
              icon={<RepositoriesIcon />}
              value={definition.repositoryId}
              disabled={busy || repositories.isPending || repositories.isError}
              options={repositoryList.map((repo) => ({
                value: repo.id,
                label: repo.name,
              }))}
              onValueChange={(value) =>
                setDefinition({
                  ...definition,
                  repositoryId: value as typeof definition.repositoryId,
                })
              }
            />
          </DialogProperties>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || unavailable}>
            {command.pending ? "Saving…" : item ? "Save" : `Create ${kind}`}
          </Button>
        </DialogFooter>
      </DialogForm>
    </Dialog>
  );
}

export function DeleteConfiguration({
  item,
  onClose,
  onDeleted,
}: {
  item: CiCdConfiguration;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const command = useCommand(),
    { workspace } = useProductWorkspace();
  const [dependencies, setDependencies] = useState<
    { id: string; name: string }[]
  >([]);
  return (
    <ConfirmDialog
      title={`Delete ${item.definition.name}?`}
      description={`This removes the ${item.definition.kind} configuration.`}
      confirmLabel="Delete"
      pending={command.pending}
      onClose={onClose}
      onConfirm={() => {
        void command
          .run(`cicd-delete:${item.id}:${item.revision}`, (idempotencyKey) =>
            client.cicd.remove({
              organisationId: workspace.organisation.id,
              id: item.id,
              expectedRevision: item.revision,
              idempotencyKey,
            }),
          )
          .then((result) => {
            if (result?.kind === "deleted") onDeleted();
            else if (result?.kind === "blocked")
              setDependencies(result.dependencies);
          });
      }}
    >
      <CommandError error={command.error} />
      {!!dependencies.length && (
        <div role="alert" className="cicd-dependencies">
          <p>Remove this environment from these pipelines first:</p>
          {dependencies.map((dependency) => (
            <Link
              key={dependency.id}
              to="/cicd/$pipelineId"
              params={{ pipelineId: dependency.id }}
            >
              {dependency.name}
            </Link>
          ))}
        </div>
      )}
    </ConfirmDialog>
  );
}
