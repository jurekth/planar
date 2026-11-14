import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@newfront/ui/components/button";
import { EmptyState } from "@newfront/ui/components/presentation";
import { IssuesIcon, PencilIcon } from "@newfront/ui/components/icons";
import { issueStatusLabels } from "@newfront/domain";
import { ViewHeader, GroupHeading } from "@/components/view-layout";
import { PageLoading, PageState, QueryFailure } from "@/components/page-state";
import { useConfiguration, useIssues } from "@/features/work/data";
import { IssueRows, StatusIcon } from "@/features/work/shared";
import { IssueEditor } from "@/features/work/issues-page";
import { useProductWorkspace } from "@/features/workspace";
import { ConfigurationEditor } from "./catalogue";
const date = (value: Date) =>
  new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
/** Project overview: summary and issues beside a properties panel. */
export function ProjectPage({ id }: { id: string }) {
  const config = useConfiguration(),
    issues = useIssues(),
    { workspace } = useProductWorkspace(),
    [creating, setCreating] = useState(false),
    [editing, setEditing] = useState(false);
  if (config.isPending || issues.isPending)
    return <PageLoading label="Loading project" />;
  if (config.isError || issues.isError)
    return (
      <QueryFailure
        error={config.error ?? issues.error ?? new Error("Project unavailable")}
        onRetry={() => {
          void config.refetch();
          void issues.refetch();
        }}
      />
    );
  const project = config.data.items.find(
    (v) => v.id === id && v.definition.kind === "project",
  );
  if (!project) return <PageState kind="missing" title="Project not found" />;
  const rows = issues.data.items.filter((issue) =>
    issue.projectIds.includes(id),
  );
  const byStatus = Object.entries(
    Object.groupBy(rows, (issue) => issue.status),
  ) as [keyof typeof issueStatusLabels, typeof rows][];
  const canWrite = workspace.role !== "viewer";
  return (
    <section>
      <ViewHeader
        title={project.definition.name}
        breadcrumb={<Link to="/projects">Projects</Link>}
        actions={
          canWrite && (
            <>
              <Button variant="ghost" onClick={() => setEditing(true)}>
                <PencilIcon size={14} />
                Edit
              </Button>
              <Button onClick={() => setCreating(true)}>New issue</Button>
            </>
          )
        }
      />
      <div className="project-layout">
        <div className="project-main">
          <div className="project-summary">
            {project.definition.description && (
              <p className="preserve-lines">{project.definition.description}</p>
            )}
          </div>
          <GroupHeading title="Issues" count={rows.length} />
          {rows.length > 0 ? (
            <IssueRows issues={rows} configuration={config.data.items} />
          ) : (
            <EmptyState
              icon={<IssuesIcon size={28} />}
              title="No issues in this project"
            />
          )}
        </div>
        <aside className="project-properties" aria-label="Properties">
          <h3>Properties</h3>
          <dl>
            <dt>Issues</dt>
            <dd>{rows.length}</dd>
            {byStatus.map(([status, group]) => (
              <div className="project-property-status" key={status}>
                <dt>
                  <StatusIcon status={status} />
                  {issueStatusLabels[status]}
                </dt>
                <dd>{group.length}</dd>
              </div>
            ))}
            <dt>Created</dt>
            <dd>{date(project.createdAt)}</dd>
            <dt>Updated</dt>
            <dd>{date(project.updatedAt)}</dd>
          </dl>
        </aside>
      </div>
      {creating && (
        <IssueEditor
          initialProjectIds={[id]}
          onClose={() => setCreating(false)}
        />
      )}
      {editing && (
        <ConfigurationEditor
          key={project.id}
          value={project}
          onClose={() => setEditing(false)}
        />
      )}
    </section>
  );
}
