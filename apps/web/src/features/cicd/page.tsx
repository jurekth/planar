import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  EllipsisIcon,
  PencilIcon,
  PipelineIcon,
  PlusIcon,
  RepositoriesIcon,
  ServerIcon,
  TrashIcon,
} from "@newfront/ui/components/icons";
import type {
  CiCdConfiguration,
  CiCdDefinition,
  CiCdRun,
} from "@newfront/domain";
import { RunStateIcon, RunStrip } from "@newfront/ui/components/indicators";
import { EmptyState } from "@newfront/ui/components/presentation";
import { Button } from "@newfront/ui/components/button";
import { Menu } from "@newfront/ui/components/primitives";
import { ViewHeader, ListToolbar } from "@/components/view-layout";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { useProductWorkspace } from "@/features/workspace";
import { useOverview } from "@/features/work/data";
import {
  runDuration,
  runSegments,
  runsOf,
  timeAgo,
  useCiCd,
  useCiCdRuns,
} from "./data";
import {
  ConfigurationDialog,
  DeleteConfiguration,
} from "./configuration-dialog";

const stateDone = new Set([
  "succeeded",
  "failed",
  "running",
  "waiting_on_human",
]);
/** The newest run in which a deploy step reached the environment. */
function latestDeployment(
  environmentId: string,
  pipelines: CiCdConfiguration[],
  runs: CiCdRun[],
) {
  for (const run of runs) {
    const pipeline = pipelines.find((item) => item.id === run.pipelineId);
    if (pipeline?.definition.kind !== "pipeline") continue;
    const deploy = pipeline.definition.steps.find(
      (step) => step.kind === "deploy" && step.environmentId === environmentId,
    );
    const step = run.steps.find((value) => value.stepId === deploy?.id);
    if (step && stateDone.has(step.state))
      return {
        state: step.state,
        at: step.startedAt ?? run.createdAt,
        pipeline,
      };
  }
  return null;
}
export function CiCdPage({
  kind = "pipeline",
}: {
  kind?: CiCdDefinition["kind"];
}) {
  const query = useCiCd(),
    runsQuery = useCiCdRuns(),
    repositories = useOverview(),
    { workspace } = useProductWorkspace();
  const navigate = useNavigate();
  const [search, setSearch] = useState(""),
    [edit, setEdit] = useState<CiCdConfiguration | "new" | null>(null),
    [deleting, setDeleting] = useState<CiCdConfiguration | null>(null);
  if (query.isPending) return <PageLoading label="Loading CI/CD" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const runs = runsQuery.data?.items ?? [];
  const items = query.data.items.filter(
    (item) =>
      item.definition.kind === kind &&
      item.definition.name.toLowerCase().includes(search.toLowerCase()),
  );
  const canWrite = workspace.role !== "viewer",
    Icon = kind === "pipeline" ? PipelineIcon : ServerIcon;
  const label = kind === "pipeline" ? "pipeline" : "environment";
  return (
    <section className="cicd-page">
      <ViewHeader
        title="CI/CD"
        actions={
          canWrite && (
            <Button onClick={() => setEdit("new")}>
              <PlusIcon size={14} />
              New {label}
            </Button>
          )
        }
      />
      <nav className="cicd-tabs" aria-label="CI/CD views">
        <Link to="/cicd" activeOptions={{ exact: true }}>
          Pipelines
        </Link>
        <Link to="/cicd/environments">Environments</Link>
      </nav>
      <ListToolbar
        search={search}
        onSearch={setSearch}
        searchLabel={`Filter ${label}s`}
      >
        <span className="collection-label">
          <Icon size={14} />
          {kind === "pipeline" ? "Pipelines" : "Environments"}
          <span className="collection-count">{items.length}</span>
        </span>
      </ListToolbar>
      {!!items.length && (
        <div className="configuration-list">
          <div
            className={`cicd-columns ${kind === "environment" ? "cicd-environment-columns" : ""}`}
            aria-hidden="true"
          >
            <span>Name</span>
            {kind === "pipeline" ? (
              <>
                <span>Repository</span>
                <span>Runs</span>
                <span>Last run</span>
              </>
            ) : (
              <>
                <span>Latest deployment</span>
                <span>Updated</span>
              </>
            )}
            <span />
          </div>
          {items.map((item) => {
            const definition = item.definition;
            const pipelineRuns = runsOf(runs, item.id);
            const last = pipelineRuns[0];
            const deployment =
              definition.kind === "environment"
                ? latestDeployment(item.id, query.data.items, runs)
                : null;
            const open = () =>
              definition.kind === "pipeline"
                ? void navigate({
                    to: "/cicd/$pipelineId",
                    params: { pipelineId: item.id },
                  })
                : setEdit(item);
            return (
              <div
                key={item.id}
                className={`cicd-row ${kind === "environment" ? "cicd-environment-row" : ""}`}
              >
                <div className="cicd-row-name">
                  <Icon size={16} />
                  <div>
                    {definition.kind === "pipeline" ? (
                      <Link
                        className="resource-name cicd-row-link"
                        to="/cicd/$pipelineId"
                        params={{ pipelineId: item.id }}
                      >
                        {definition.name}
                      </Link>
                    ) : (
                      <button
                        className="resource-name cicd-row-link"
                        onClick={() => setEdit(item)}
                      >
                        {definition.name}
                      </button>
                    )}
                    {definition.description && (
                      <span className="product-note">
                        {definition.description}
                      </span>
                    )}
                  </div>
                </div>
                {definition.kind === "pipeline" ? (
                  <>
                    <span className="cicd-repository">
                      <RepositoriesIcon size={13} />
                      <span>
                        {repositories.data?.repositories.find(
                          (repo) => repo.id === definition.repositoryId,
                        )?.name ??
                          (repositories.isError ? "Unavailable" : "Loading…")}
                      </span>
                    </span>
                    <span className="cicd-runs">
                      {pipelineRuns.length ? (
                        <RunStrip segments={runSegments(pipelineRuns)} />
                      ) : (
                        <span className="cicd-muted">No runs</span>
                      )}
                    </span>
                    <span className="cicd-last-run">
                      {last && (
                        <>
                          <RunStateIcon state={last.state} />
                          <span>
                            {[runDuration(last), timeAgo(last.createdAt)]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </>
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="cicd-last-run">
                      {deployment ? (
                        <>
                          <RunStateIcon state={deployment.state} />
                          <span>
                            {timeAgo(deployment.at)} ·{" "}
                            {deployment.pipeline.definition.name}
                          </span>
                        </>
                      ) : (
                        <span className="cicd-muted">Not deployed</span>
                      )}
                    </span>
                    <time
                      className="resource-date"
                      dateTime={new Date(item.updatedAt).toISOString()}
                      title={new Date(item.updatedAt).toLocaleString()}
                    >
                      {new Date(item.updatedAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </time>
                  </>
                )}
                {canWrite ? (
                  <Menu.Root>
                    <Menu.Trigger
                      className="icon-button cicd-row-menu"
                      aria-label={`Options for ${definition.name}`}
                    >
                      <EllipsisIcon size={16} />
                    </Menu.Trigger>
                    <Menu.Portal>
                      <Menu.Positioner sideOffset={4} align="end">
                        <Menu.Popup>
                          <Menu.Item onClick={open}>
                            <PencilIcon size={14} />
                            Edit
                          </Menu.Item>
                          <Menu.Separator />
                          <Menu.Item
                            className="menu-destructive"
                            onClick={() => setDeleting(item)}
                          >
                            <TrashIcon size={14} />
                            Delete
                          </Menu.Item>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.Root>
                ) : (
                  <span className="resource-menu-space" />
                )}
              </div>
            );
          })}
        </div>
      )}
      {!items.length && (
        <EmptyState
          icon={<Icon size={28} />}
          title={search ? "No matching results" : `No ${label}s`}
          action={
            search ? (
              <Button variant="secondary" onClick={() => setSearch("")}>
                Clear filter
              </Button>
            ) : undefined
          }
        />
      )}
      {edit && (
        <ConfigurationDialog
          kind={kind}
          item={edit === "new" ? undefined : edit}
          onClose={() => setEdit(null)}
          onSaved={(item) => {
            setEdit(null);
            if (item.definition.kind === "pipeline")
              void navigate({
                to: "/cicd/$pipelineId",
                params: { pipelineId: item.id },
              });
          }}
        />
      )}
      {deleting && (
        <DeleteConfiguration
          item={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => setDeleting(null)}
        />
      )}
    </section>
  );
}
