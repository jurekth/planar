import { WorkStatus } from "@/components/work-status";
import { fixtureView } from "@/features/workspace";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useWorkspace } from "@/mocks/workspace-store";
import { tasks } from "@/mocks/workspace";
import {
  ViewHeader,
  ListToolbar,
  GroupHeading,
} from "@/components/view-layout";
import { OriginBadge } from "@/components/origin-badge";
import { PageState } from "@/components/page-state";
export const Route = createFileRoute("/_authenticated/tasks")({
  component: fixtureView(Tasks, "Tasks"),
});
function Tasks() {
  const s = useWorkspace();
  const [scope, setScope] = useState("team");
  const [source, setSource] = useState("all");
  const [search, setSearch] = useState("");
  const rows = s.mock
    ? tasks.filter(
        (t) =>
          (s.teamId === "all" || t.teamId === s.teamId) &&
          (scope === "all" ||
            (scope === "mine" && t.assigneeId === s.userId) ||
            (scope === "team" && s.currentUser.teamIds.includes(t.teamId))) &&
          (source === "all" || t.origin.kind === source) &&
          t.title.toLowerCase().includes(search.toLowerCase()),
      )
    : [];
  return (
    <section>
      <ViewHeader title="Tasks" subtitle="Team work" />
      <ListToolbar
        search={search}
        onSearch={setSearch}
        searchLabel="Filter tasks"
      >
        <select
          aria-label="Task ownership scope"
          className="pipeline-filter"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
        >
          <option value="mine">Mine</option>
          <option value="team">My team</option>
          <option value="all">All</option>
        </select>
        <select
          aria-label="Task source"
          className="pipeline-filter"
          value={source}
          onChange={(e) => setSource(e.target.value)}
        >
          {["all", "human", "automation", "event", "schedule"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </ListToolbar>
      {s.mock && (
        <div className="sample-notice">
          Sample tasks and PR artifacts · repository issues will appear in
          project navigation.
        </div>
      )}
      <GroupHeading title="Task / source" count={rows.length} />
      {!rows.length ? (
        <PageState
          kind="empty"
          title="No tasks in this view"
          description={
            s.mock
              ? "Try another team or filter."
              : "Task orchestration is not connected. Real issues remain available under each project."
          }
        />
      ) : (
        rows.map((t) => (
          <div key={t.id} className="data-row attention-row">
            <span className="row-id">{t.id}</span>
            <Link
              to="/task/$taskId"
              params={{ taskId: t.id }}
              className="row-title"
            >
              {t.title}
            </Link>
            <OriginBadge origin={t.origin} />
            <span className="row-meta">
              <WorkStatus
                status={
                  s.attention.find((a) => a.id === t.attentionId)?.status ||
                  t.status
                }
              />
            </span>
          </div>
        ))
      )}
    </section>
  );
}
