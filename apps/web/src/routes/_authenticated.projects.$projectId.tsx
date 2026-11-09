import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Columns3, GitBranch, List, UserRound } from "lucide-react";
import {
  projects,
  stages,
  type WorkItem,
  type Artifact,
} from "@/mocks/planning";
import { fixtureView } from "@/features/workspace";
import { PageState } from "@/components/page-state";
import { Dialog } from "@newfront/ui/components/dialog";
import { StatusIcon, type PipelineStatus } from "@/components/status-icon";
import {
  GroupHeading,
  ListToolbar,
  ViewHeader,
} from "@/components/view-layout";
export const Route = createFileRoute("/_authenticated/projects/$projectId")({
  component: fixtureView(ProjectSpace, "Project"),
});
const statuses: Record<WorkItem["stage"], PipelineStatus> = {
  Explore: "backlog",
  Queued: "queued",
  Building: "running",
  Review: "review",
  Done: "done",
};
function ArtifactLink({ artifact }: { artifact: Artifact }) {
  return (
    <span
      className="artifact-link"
      aria-disabled="true"
      title="Sample artifact"
    >
      <GitBranch className="size-4 text-muted-foreground" />
      <span className="truncate">{artifact.label}</span>
    </span>
  );
}
function WorkDetail({
  item,
  onClose,
}: {
  item: WorkItem;
  onClose: () => void;
}) {
  return (
    <Dialog title={item.id} onClose={onClose} className="work-dialog">
      <div className="issue-detail-grid">
        <div className="issue-main">
          <h2 className="detail-title">{item.title}</h2>
          <p className="mt-4 text-base text-muted-foreground">{item.summary}</p>
          <div className="issue-description">
            <p>{item.note}</p>
            <h3 className="mt-8 mb-3 font-medium">Acceptance checks</h3>
            <ul className="space-y-2">
              {item.acceptance.map((check) => (
                <li key={check} className="flex items-start gap-2">
                  <StatusIcon status="queued" />
                  {check}
                </li>
              ))}
            </ul>
          </div>
          <h3 className="mb-3 font-medium">Implementation</h3>
          <div className="space-y-2">
            {item.artifacts.map((artifact) => (
              <ArtifactLink key={artifact.label} artifact={artifact} />
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Sample brief · artifacts are presentation examples.
          </p>
        </div>
        <aside className="issue-properties">
          <h3>Properties</h3>
          <p className="property-value">
            <StatusIcon status={statuses[item.stage]} />
            {item.stage}
          </p>
          <p className="property-value">
            <UserRound className="size-4 text-muted-foreground" />
            {item.owner}
          </p>
          <h3>Effort</h3>
          <p>{item.effort}</p>
          <h3>Milestone</h3>
          <p>{item.milestone}</p>
          <h3>Category</h3>
          <p>{item.category}</p>
        </aside>
      </div>
    </Dialog>
  );
}
function ProjectSpace() {
  const { projectId } = Route.useParams();
  const project = projects.find((project) => project.id === projectId);
  const [view, setView] = useState<"board" | "list" | "milestones">(
    window.location.hash === "#roadmap" ? "milestones" : "board",
  );
  const [filter, setFilter] = useState("");
  const [active, setActive] = useState<WorkItem | null>(null);
  if (!project) return <PageState kind="missing" title="Project not found" />;
  const visible = project.items.filter((item) =>
    `${item.title} ${item.id}`.toLowerCase().includes(filter.toLowerCase()),
  );
  return (
    <section>
      <ViewHeader title={project.name} />
      <ListToolbar
        search={filter}
        onSearch={setFilter}
        searchLabel="Filter planned work"
      >
        <button
          className="tab-pill"
          aria-pressed={view === "board"}
          onClick={() => setView("board")}
        >
          <Columns3 className="size-3.5" />
          Board
        </button>
        <button
          className="tab-pill"
          aria-pressed={view === "list"}
          onClick={() => setView("list")}
        >
          <List className="size-3.5" />
          List
        </button>
        <button
          className="tab-pill"
          aria-pressed={view === "milestones"}
          onClick={() => setView("milestones")}
        >
          Milestones
        </button>
      </ListToolbar>
      <div className="sample-notice">
        Sample plan · planning data is local to this preview.
      </div>
      {!visible.length ? (
        <PageState
          kind="empty"
          title="No planned work"
          description="Try another filter."
        />
      ) : view === "board" ? (
        <div id="flow-board" className="work-board">
          {stages.map((stage) => (
            <section
              key={stage.name}
              aria-label={`${stage.name} work items`}
              className="board-column"
            >
              <div className="board-heading">
                <StatusIcon status={statuses[stage.name]} />
                <h2>{stage.name}</h2>
                <span>
                  {visible.filter((i) => i.stage === stage.name).length}
                </span>
              </div>
              {visible
                .filter((i) => i.stage === stage.name)
                .map((item) => (
                  <button
                    key={item.id}
                    className="work-card"
                    onClick={() => setActive(item)}
                  >
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      <StatusIcon status={statuses[item.stage]} />
                      {item.id}
                    </span>
                    <span className="my-3 block font-medium">{item.title}</span>
                    <span className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{item.category}</span>
                      <span className="mini-avatar">{item.initials}</span>
                    </span>
                  </button>
                ))}
            </section>
          ))}
        </div>
      ) : view === "list" ? (
        <>
          {stages.map((stage) => (
            <section key={stage.name}>
              <GroupHeading
                title={stage.name}
                count={visible.filter((i) => i.stage === stage.name).length}
              />
              <div className="data-list">
                {visible
                  .filter((i) => i.stage === stage.name)
                  .map((item) => (
                    <button
                      key={item.id}
                      className="data-row w-full text-left"
                      onClick={() => setActive(item)}
                    >
                      <span className="row-id">{item.id}</span>
                      <StatusIcon status={statuses[item.stage]} />
                      <span className="row-title">{item.title}</span>
                      <span className="row-meta">{item.owner}</span>
                    </button>
                  ))}
              </div>
            </section>
          ))}
        </>
      ) : (
        <div className="screen-body">
          <h2 id="roadmap" className="mb-6 text-base font-medium">
            Milestones
          </h2>
          {[...new Set(project.items.map((i) => i.milestone))].map((name) => {
            const work = visible.filter((i) => i.milestone === name);
            const done = work.filter((i) => i.stage === "Done").length;
            return (
              <section key={name} className="milestone">
                <div className="flex items-center gap-3">
                  <StatusIcon
                    status={
                      work.length > 0 && done === work.length
                        ? "done"
                        : "running"
                    }
                  />
                  <h3 className="font-medium">{name}</h3>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {done} / {work.length} completed
                  </span>
                </div>
                <div
                  className="milestone-progress"
                  role="progressbar"
                  aria-label={name}
                  aria-valuenow={done}
                  aria-valuemin={0}
                  aria-valuemax={work.length}
                >
                  <span
                    style={{
                      width: `${work.length ? (done / work.length) * 100 : 0}%`,
                    }}
                  />
                </div>
                {work.map((item) => (
                  <button
                    key={item.id}
                    className="data-row w-full text-left"
                    onClick={() => setActive(item)}
                  >
                    <span className="row-id">{item.id}</span>
                    <span className="row-title">{item.title}</span>
                    <StatusIcon status={statuses[item.stage]} />
                  </button>
                ))}
              </section>
            );
          })}
        </div>
      )}
      {active && <WorkDetail item={active} onClose={() => setActive(null)} />}
    </section>
  );
}
