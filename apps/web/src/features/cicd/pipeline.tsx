import { definitionError } from "./validation";
import { useState } from "react";
import { Link, useBlocker, useNavigate } from "@tanstack/react-router";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BuildIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  DeployIcon,
  EllipsisIcon,
  InfoIcon,
  PlayIcon,
  PlusIcon,
  TestIcon,
  TrashIcon,
} from "@newfront/ui/components/icons";
import {
  CiCdDefinitionSchema,
  type CiCdConfiguration,
  type CiCdDefinition,
} from "@newfront/domain";
import { Button, IconButton } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import { Select } from "@newfront/ui/components/select";
import { Menu, Disclosure } from "@newfront/ui/components/primitives";
import { ConfirmDialog } from "@newfront/ui/components/alert-dialog";
import { ViewHeader } from "@/components/view-layout";
import { PageLoading, QueryFailure, PageState } from "@/components/page-state";
import { useProductWorkspace } from "@/features/workspace";
import { useOverview, useCommand } from "@/features/work/data";
import { CommandError } from "@/features/work/shared";
import { client } from "@/utils/orpc";
import { runsOf, useCiCd, useCiCdRuns } from "./data";
import { RunHistory } from "./run-history";
import { DeleteConfiguration } from "./configuration-dialog";
import { ExecutionDialog } from "./execution-dialog";

type Pipeline = Extract<CiCdDefinition, { kind: "pipeline" }>;
type Step = Pipeline["steps"][number];
const stepIcons = { build: BuildIcon, check: TestIcon, deploy: DeployIcon };
const stepLabels = { build: "Build", check: "Check", deploy: "Deploy" };
export function PipelinePage({ id }: { id: string }) {
  const query = useCiCd();
  if (query.isPending) return <PageLoading label="Loading pipeline" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const item = query.data.items.find((item) => item.id === id);
  if (!item || item.definition.kind !== "pipeline")
    return <PageState kind="missing" title="Pipeline not found" />;
  return (
    <PipelineEditor
      key={item.id}
      item={item}
      initial={item.definition}
      items={query.data.items}
      capabilities={query.data.capabilities}
    />
  );
}
function PipelineEditor({
  item,
  initial,
  items,
  capabilities,
}: {
  item: CiCdConfiguration;
  initial: Pipeline;
  items: CiCdConfiguration[];
  capabilities: Awaited<ReturnType<typeof client.cicd.list>>["capabilities"];
}) {
  const [definition, setDefinition] = useState(initial),
    [saved, setSaved] = useState(JSON.stringify(initial)),
    [revision, setRevision] = useState(item.revision),
    [selected, setSelected] = useState(""),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [deleting, setDeleting] = useState(false),
    [execution, setExecution] = useState<{ environmentId?: string } | null>(
      null,
    );
  const { workspace } = useProductWorkspace(),
    runs = runsOf(useCiCdRuns().data?.items ?? [], item.id),
    repositories = useOverview(),
    command = useCommand(),
    navigate = useNavigate();
  const dirty = JSON.stringify(definition) !== saved,
    canWrite = workspace.role !== "viewer",
    disabled = !canWrite || command.pending;
  const blocker = useBlocker({
    shouldBlockFn: () => dirty,
    enableBeforeUnload: () => dirty,
    withResolver: true,
  });
  const environments = items.filter(
    (item) => item.definition.kind === "environment",
  );
  function update(next: Pipeline) {
    setDefinition(next);
    setError("");
    setMessage("");
  }
  function updateStep(next: Step) {
    update({
      ...definition,
      steps: definition.steps.map((step) =>
        step.id === next.id ? next : step,
      ),
    });
  }
  function addStep(kind: Step["kind"]) {
    const id = crypto.randomUUID();
    const step: Step =
      kind === "deploy"
        ? { id, kind, name: "Deploy", environmentId: environments[0]?.id ?? "" }
        : {
            id,
            kind,
            name: stepLabels[kind],
            command: "",
            timeoutSeconds: 600,
          };
    update({ ...definition, steps: [...definition.steps, step] });
    setSelected(id);
    requestAnimationFrame(() =>
      document.getElementById(`step-name-${id}`)?.focus(),
    );
  }
  function removeStep(index: number) {
    const steps = definition.steps.filter((_, position) => position !== index);
    const next = steps[Math.min(index, steps.length - 1)];
    update({ ...definition, steps });
    if (selected === definition.steps[index]?.id) setSelected(next?.id ?? "");
    requestAnimationFrame(() => {
      document
        .getElementById(next ? `step-toggle-${next.id}` : "cicd-add-step")
        ?.focus();
    });
  }
  function move(index: number, offset: number) {
    const steps = [...definition.steps];
    [steps[index], steps[index + offset]] = [
      steps[index + offset]!,
      steps[index]!,
    ];
    update({ ...definition, steps });
  }
  async function save() {
    const parsed = CiCdDefinitionSchema.safeParse(definition);
    if (!parsed.success) {
      setError(definitionError(parsed.error));
      return;
    }
    const result = await command.run(
      `cicd-save:${item.id}:${revision}:${JSON.stringify(parsed.data)}`,
      (idempotencyKey) =>
        client.cicd.save({
          organisationId: workspace.organisation.id,
          id: item.id,
          expectedRevision: revision,
          definition: parsed.data,
          idempotencyKey,
        }),
    );
    if (result) {
      if (result.definition.kind === "pipeline")
        setDefinition(result.definition);
      setSaved(JSON.stringify(result.definition));
      setRevision(result.revision);
      setMessage("Saved");
    }
  }
  const changedElsewhere = item.revision !== revision;
  return (
    <section className="cicd-page">
      <ViewHeader
        title={item.definition.name}
        breadcrumb={<Link to="/cicd">CI/CD</Link>}
        subtitle={dirty ? "Unsaved changes" : message}
        actions={
          <>
            {canWrite && (
              <>
                <Button
                  variant="secondary"
                  disabled={dirty || command.pending || changedElsewhere}
                  title={dirty ? "Save changes before running" : undefined}
                  onClick={() => setExecution({})}
                >
                  <PlayIcon size={13} />
                  Run pipeline
                </Button>
                <Button
                  disabled={disabled || !dirty}
                  onClick={() => void save()}
                >
                  {command.pending ? "Saving…" : "Save"}
                </Button>
                <Menu.Root>
                  <Menu.Trigger
                    className="icon-button"
                    aria-label="Pipeline options"
                  >
                    <EllipsisIcon size={16} />
                  </Menu.Trigger>
                  <Menu.Portal>
                    <Menu.Positioner sideOffset={4} align="end">
                      <Menu.Popup>
                        <Menu.Item
                          className="menu-destructive"
                          onClick={() => setDeleting(true)}
                        >
                          <TrashIcon size={14} />
                          Delete pipeline
                        </Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.Root>
              </>
            )}
          </>
        }
      />
      <div className="cicd-editor-layout">
        <div className="cicd-steps">
          <CommandError error={error || command.error} />
          {changedElsewhere && (
            <p role="alert" className="form-error">
              This pipeline changed elsewhere. Reload it before saving.{" "}
              <Button variant="link" onClick={() => window.location.reload()}>
                Reload
              </Button>
            </p>
          )}
          <div className="cicd-section-heading">
            <h2>Steps</h2>
            <span className="cicd-count">{definition.steps.length}</span>
          </div>
          <ol className="cicd-step-list">
            {definition.steps.map((step, index) => {
              const Icon = stepIcons[step.kind],
                open = selected === step.id;
              return (
                <li key={step.id} className="cicd-step" data-expanded={open}>
                  <div className="cicd-step-heading">
                    <button
                      className="cicd-step-toggle"
                      id={`step-toggle-${step.id}`}
                      aria-expanded={open}
                      aria-controls={`step-${step.id}`}
                      onClick={() => setSelected(open ? "" : step.id)}
                    >
                      <span className="cicd-step-number">{index + 1}</span>
                      <span className="cicd-step-kind" data-kind={step.kind}>
                        <Icon size={14} />
                      </span>
                      <span className="cicd-step-title">
                        {step.name || stepLabels[step.kind]}
                      </span>
                      <span className="cicd-step-summary">
                        {step.kind === "deploy"
                          ? (environments.find(
                              (env) => env.id === step.environmentId,
                            )?.definition.name ?? "No environment")
                          : step.command}
                      </span>
                      {open ? (
                        <ChevronDownIcon size={13} />
                      ) : (
                        <ChevronRightIcon size={13} />
                      )}
                    </button>
                    {canWrite && (
                      <div className="cicd-step-actions">
                        <IconButton
                          label={`Move step ${index + 1} up`}
                          disabled={disabled || index === 0}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUpIcon size={13} />
                        </IconButton>
                        <IconButton
                          label={`Move step ${index + 1} down`}
                          disabled={
                            disabled || index === definition.steps.length - 1
                          }
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDownIcon size={13} />
                        </IconButton>
                        <IconButton
                          label={`Delete step ${index + 1}`}
                          disabled={disabled}
                          onClick={() => removeStep(index)}
                        >
                          <TrashIcon size={13} />
                        </IconButton>
                      </div>
                    )}
                  </div>
                  {open && (
                    <div
                      id={`step-${step.id}`}
                      className="cicd-step-fields product-form"
                    >
                      <label>
                        Name
                        <Input
                          id={`step-name-${step.id}`}
                          value={step.name}
                          maxLength={120}
                          disabled={disabled}
                          onChange={(e) =>
                            updateStep({ ...step, name: e.target.value })
                          }
                        />
                      </label>
                      {step.kind === "deploy" ? (
                        <>
                          <label>
                            Environment
                            <Select
                              aria-label="Deployment environment"
                              disabled={disabled}
                              value={step.environmentId}
                              options={[
                                { value: "", label: "Select environment…" },
                                ...environments.map((item) => ({
                                  value: item.id,
                                  label: item.definition.name,
                                })),
                              ]}
                              onValueChange={(environmentId) =>
                                updateStep({ ...step, environmentId })
                              }
                            />
                          </label>
                          {!environments.length && (
                            <p className="product-note">
                              Create an environment in{" "}
                              <Link to="/cicd/environments">Environments</Link>{" "}
                              before adding deployment.
                            </p>
                          )}
                          {canWrite && (
                            <Button
                              variant="secondary"
                              disabled={
                                dirty ||
                                command.pending ||
                                !step.environmentId ||
                                changedElsewhere
                              }
                              onClick={() =>
                                setExecution({
                                  environmentId: step.environmentId,
                                })
                              }
                            >
                              <DeployIcon size={13} />
                              Deploy
                            </Button>
                          )}
                        </>
                      ) : (
                        <>
                          <label>
                            Command
                            <Textarea
                              className="cicd-command"
                              rows={3}
                              value={step.command}
                              maxLength={20000}
                              placeholder={
                                step.kind === "build"
                                  ? "e.g. bun run build"
                                  : "e.g. bun run lint"
                              }
                              disabled={disabled}
                              spellCheck={false}
                              onChange={(e) =>
                                updateStep({ ...step, command: e.target.value })
                              }
                            />
                          </label>
                          <label className="cicd-timeout">
                            Timeout (seconds)
                            <Input
                              type="number"
                              min={1}
                              max={86400}
                              value={step.timeoutSeconds}
                              disabled={disabled}
                              onChange={(e) =>
                                updateStep({
                                  ...step,
                                  timeoutSeconds: Number(e.target.value),
                                })
                              }
                            />
                          </label>
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {!definition.steps.length && (
            <p className="product-note">Add a step to save this pipeline.</p>
          )}
          {canWrite && (
            <Menu.Root>
              <Menu.Trigger
                className="cicd-add-step"
                id="cicd-add-step"
                disabled={disabled || definition.steps.length >= 100}
              >
                <PlusIcon size={14} />
                Add step
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner sideOffset={4} align="start">
                  <Menu.Popup>
                    {(["build", "check", "deploy"] as const).map((kind) => {
                      const Icon = stepIcons[kind];
                      return (
                        <Menu.Item key={kind} onClick={() => addStep(kind)}>
                          <Icon size={14} />
                          {stepLabels[kind]}
                        </Menu.Item>
                      );
                    })}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          )}
          <RunHistory runs={runs} steps={definition.steps} />
        </div>
        <aside className="cicd-properties">
          <div className="cicd-section-heading">
            <h2>Properties</h2>
          </div>
          <div className="product-form">
            <label>
              Name
              <Input
                value={definition.name}
                maxLength={120}
                disabled={disabled}
                onChange={(e) =>
                  update({ ...definition, name: e.target.value })
                }
              />
            </label>
            <label>
              Repository
              <Select
                aria-label="Pipeline repository"
                value={definition.repositoryId}
                disabled={
                  disabled || repositories.isPending || repositories.isError
                }
                options={(repositories.data?.repositories ?? []).map(
                  (repo) => ({ value: repo.id, label: repo.name }),
                )}
                onValueChange={(value) =>
                  update({
                    ...definition,
                    repositoryId: value as Pipeline["repositoryId"],
                  })
                }
              />
            </label>
            {repositories.isError && (
              <p role="alert" className="form-error">
                Couldn’t load repositories.{" "}
                <Button
                  variant="link"
                  onClick={() => void repositories.refetch()}
                >
                  Retry
                </Button>
              </p>
            )}
            <label>
              Description
              <Textarea
                rows={3}
                value={definition.description}
                maxLength={4000}
                disabled={disabled}
                onChange={(e) =>
                  update({ ...definition, description: e.target.value })
                }
              />
            </label>
          </div>
          <Disclosure
            title={
              <>
                <InfoIcon size={14} />
                Availability
              </>
            }
            className="cicd-availability"
          >
            <dl>
              {Object.entries(capabilities).map(([key, capability]) => (
                <div key={key}>
                  <dt>{key[0]!.toUpperCase() + key.slice(1)}</dt>
                  <dd>
                    {capability.kind === "unavailable"
                      ? "Unavailable"
                      : capability.kind}
                  </dd>
                </div>
              ))}
            </dl>
          </Disclosure>
        </aside>
      </div>
      {execution && (
        <ExecutionDialog
          item={{ ...item, definition, revision }}
          environments={environments}
          environmentId={execution.environmentId}
          onClose={() => setExecution(null)}
        />
      )}
      {deleting && (
        <DeleteConfiguration
          item={{ ...item, revision }}
          onClose={() => setDeleting(false)}
          onDeleted={() => {
            setSaved(JSON.stringify(definition));
            void navigate({ to: "/cicd", ignoreBlocker: true });
          }}
        />
      )}
      {blocker.status === "blocked" && (
        <ConfirmDialog
          title="Discard changes?"
          description="Your pipeline has unsaved changes."
          confirmLabel="Discard"
          onClose={() => blocker.reset()}
          onConfirm={() => blocker.proceed()}
        />
      )}
    </section>
  );
}
