import { Link } from "@tanstack/react-router";
import { Form } from "@newfront/ui/components/primitives";
import { WorkflowInvocation } from "@/features/automation/workflow-invocation";
import { useRun } from "@/features/automation/run-view";
import {
  AgentsIcon,
  LabelIcon,
  PencilIcon,
  PlayIcon,
  ProjectsIcon,
  UserIcon,
} from "@newfront/ui/components/icons";
import {
  IssueStatusIcon,
  RunStateIcon,
  runStateLabels,
} from "@newfront/ui/components/indicators";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  UserIdSchema,
  IssueIdSchema,
  issueStatusLabels,
  IssueStatusSchema,
  type IssueId,
} from "@newfront/domain";
import type { Issue, Run } from "@/utils/orpc";
import { Button } from "@newfront/ui/components/button";
import { Textarea } from "@newfront/ui/components/textarea";
import { Select } from "@newfront/ui/components/select";
import { MultiSelect } from "@newfront/ui/components/multi-select";
import { PageLoading, QueryFailure, PageState } from "@/components/page-state";
import { ViewHeader } from "@/components/view-layout";
import { useProductWorkspace } from "@/features/workspace";
import { client } from "@/utils/orpc";
import {
  useIssue,
  useCommand,
  useConfiguration,
  useMembers,
  useOverview,
} from "./data";
import { CommandError, TagIcon, formatShortDate, initials } from "./shared";
import { IssueEditor } from "./issues-page";
export function IssuePage({ id }: { id: string }) {
  const parsed = IssueIdSchema.safeParse(id);
  return parsed.success ? (
    <IssueDetail key={id} issueId={parsed.data} />
  ) : (
    <PageState kind="missing" title="Issue not found" />
  );
}
function IssueDetail({ issueId }: { issueId: IssueId }) {
  const query = useIssue(issueId),
    config = useConfiguration(),
    members = useMembers(),
    overview = useOverview(),
    command = useCommand(),
    { workspace } = useProductWorkspace();
  const [editing, setEditing] = useState(false),
    [body, setBody] = useState(""),
    [kind, setKind] = useState("comment"),
    [workflowId, setWorkflowId] = useState(""),
    [showAllRuns, setShowAllRuns] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target instanceof HTMLElement &&
          e.target.closest(
            'input,textarea,[contenteditable="true"],[role="combobox"],dialog,[role="dialog"]',
          ))
      )
        return;
      const label = { s: "Status", a: "Assignee" }[e.key.toLowerCase()];
      if (label) {
        const target = document.querySelector<HTMLButtonElement>(
          `button[aria-label="${label}"]`,
        );
        if (target && !target.disabled) {
          e.preventDefault();
          target.click();
        }
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  if (query.isPending || config.isPending)
    return <PageLoading label="Loading issue" />;
  if (query.isError || config.isError)
    return (
      <QueryFailure
        error={query.error ?? config.error ?? new Error("Unavailable")}
        onRetry={() => {
          void query.refetch();
          void config.refetch();
        }}
      />
    );
  const { issue, comments, tagChanges } = query.data;
  if (issue.organisationId !== workspace.organisation.id)
    return (
      <PageState
        kind="missing"
        title="Issue belongs to another workspace"
        description="Switch workspaces to open it."
      />
    );
  const items = config.data.items,
    canWrite = workspace.role !== "viewer",
    workflows = items.filter((v) => v.definition.kind === "workflow"),
    runs = overview.data?.runs.filter((v) => v.issueId === issue.id) ?? [];
  const update = (
    changes: Partial<
      Pick<Issue, "status" | "assigneeId" | "delegateAgentId" | "projectIds">
    >,
  ) =>
    command.run(
      `properties:${issue.version}:${JSON.stringify(changes)}`,
      (idempotencyKey) =>
        client.issues.update({
          issueId,
          expectedVersion: issue.version,
          title: issue.title,
          description: issue.description,
          acceptanceCriteria: issue.acceptanceCriteria,
          scope: issue.scope,
          status: issue.status,
          assigneeId: issue.assigneeId,
          delegateAgentId: issue.delegateAgentId,
          projectIds: issue.projectIds,
          ...changes,
          idempotencyKey,
        }),
    );
  const tags = (tagIds: string[]) =>
    command.run(`tags:${issue.version}:${tagIds.join()}`, (idempotencyKey) =>
      client.issues.setTags({
        issueId,
        expectedVersion: issue.version,
        tagIds,
        idempotencyKey,
      }),
    );
  async function comment(e: FormEvent) {
    e.preventDefault();
    if (
      await command.run(`comment:${kind}:${body}`, (idempotencyKey) =>
        client.issues.comment({
          issueId,
          body,
          kind: kind === "feedback" ? "feedback" : "comment",
          idempotencyKey,
        }),
      )
    )
      setBody("");
  }
  return (
    <section>
      <ViewHeader
        breadcrumb={<Link to="/issues">Issues</Link>}
        title={issue.title}
        actions={
          canWrite && (
            <Button variant="ghost" onClick={() => setEditing(true)}>
              <PencilIcon size={14} />
              Edit
            </Button>
          )
        }
      />
      <div className="issue-detail">
        <article className="issue-main">
          <CommandError error={command.error} />
          <h1>{issue.title}</h1>
          {issue.description ? (
            <p className="preserve-lines">{issue.description}</p>
          ) : (
            <p className="issue-placeholder">No description</p>
          )}
          {issue.acceptanceCriteria && (
            <section className="issue-block">
              <h2>Acceptance criteria</h2>
              <p className="preserve-lines">{issue.acceptanceCriteria}</p>
            </section>
          )}
          <section className="issue-block">
            <div className="issue-block-heading">
              <h2>
                Workflow runs
                {runs.length > 0 && <span>{runs.length}</span>}
              </h2>
              {canWrite && (
                <div className="issue-run-start">
                  <Select
                    variant="pill"
                    aria-label="Workflow"
                    placeholder="Run workflow"
                    icon={<PlayIcon />}
                    value={workflowId}
                    onValueChange={setWorkflowId}
                    options={workflows.map((v) => ({
                      value: v.id,
                      label: v.definition.name,
                    }))}
                  />
                </div>
              )}
            </div>
            {canWrite &&
              (() => {
                const selected = workflows.find((w) => w.id === workflowId);
                return selected ? (
                  <WorkflowInvocation
                    key={selected.id}
                    item={selected}
                    issueId={issue.id}
                  />
                ) : null;
              })()}
            {runs.length > 0 && (
              <div className="issue-runs">
                {(showAllRuns ? runs : runs.slice(0, RUNS_COLLAPSED)).map(
                  (run) => (
                    <IssueRunRow key={run.id} run={run} />
                  ),
                )}
                {runs.length > RUNS_COLLAPSED && (
                  <Button
                    variant="plain"
                    className="issue-runs-toggle"
                    onClick={() => setShowAllRuns((open) => !open)}
                  >
                    {showAllRuns
                      ? "Show fewer"
                      : `Show ${runs.length - RUNS_COLLAPSED} more`}
                  </Button>
                )}
              </div>
            )}
          </section>
          <section className="issue-block">
            <h2>Activity</h2>
            <div className="issue-timeline">
              {[
                ...tagChanges.map((change) => ({
                  kind: "tag" as const,
                  data: change,
                })),
                ...comments.map((comment) => ({
                  kind: "comment" as const,
                  data: comment,
                })),
              ]
                .sort(
                  (a, b) =>
                    new Date(a.data.createdAt).getTime() -
                    new Date(b.data.createdAt).getTime(),
                )
                .map((entry) =>
                  entry.kind === "tag" ? (
                    <div className="issue-activity" key={entry.data.id}>
                      <LabelIcon size={14} aria-hidden />
                      <span>
                        <strong>
                          {members.data?.find(
                            (m) => m.userId === entry.data.actorId,
                          )?.name ?? "Someone"}
                        </strong>{" "}
                        {entry.data.effect}{" "}
                        <strong>{entry.data.tagName}</strong>
                        {entry.data.source !== "human" && (
                          <> via {entry.data.source}</>
                        )}
                      </span>
                      <time
                        title={new Date(entry.data.createdAt).toLocaleString()}
                      >
                        {formatShortDate(entry.data.createdAt)}
                      </time>
                    </div>
                  ) : (
                    <article className="issue-comment" key={entry.data.id}>
                      <header>
                        <span className="avatar-chip" aria-hidden>
                          {initials(entry.data.authorName)}
                        </span>
                        <strong>{entry.data.authorName}</strong>
                        {entry.data.kind === "feedback" && (
                          <span className="issue-comment-kind">Feedback</span>
                        )}
                        <time
                          title={new Date(
                            entry.data.createdAt,
                          ).toLocaleString()}
                        >
                          {formatShortDate(entry.data.createdAt)}
                        </time>
                      </header>
                      <p className="preserve-lines">{entry.data.body}</p>
                    </article>
                  ),
                )}
            </div>
            {canWrite && (
              <Form className="issue-composer-card" onSubmit={comment}>
                <Textarea
                  variant="plain"
                  aria-label="Comment"
                  placeholder="Leave a comment…"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  required
                  maxLength={20000}
                  rows={3}
                />
                <div className="issue-composer-actions">
                  <Select
                    variant="pill"
                    aria-label="Message type"
                    value={kind}
                    onValueChange={setKind}
                    options={[
                      { value: "comment", label: "Comment" },
                      { value: "feedback", label: "Feedback" },
                    ]}
                  />
                  <Button
                    type="submit"
                    disabled={command.pending || !body.trim()}
                  >
                    Send
                  </Button>
                </div>
              </Form>
            )}
          </section>
        </article>
        <aside className="issue-properties" aria-label="Properties">
          <h2>Properties</h2>
          <PropertyRow label="Status" shortcut="S">
            <Select
              variant="ghost"
              aria-label="Status"
              disabled={!canWrite || command.pending}
              value={issue.status}
              onValueChange={(value) =>
                void update({ status: IssueStatusSchema.parse(value) })
              }
              options={IssueStatusSchema.options.map((value) => ({
                value,
                label: issueStatusLabels[value],
                icon: <IssueStatusIcon status={value} />,
              }))}
            />
          </PropertyRow>
          <PropertyRow label="Assignee" shortcut="A">
            <Select
              variant="ghost"
              aria-label="Assignee"
              icon={<UserIcon />}
              disabled={!canWrite || command.pending || members.isError}
              value={issue.assigneeId ?? ""}
              onValueChange={(value) =>
                void update({
                  assigneeId: value ? UserIdSchema.parse(value) : null,
                })
              }
              options={[
                { value: "", label: "Unassigned" },
                ...(members.data ?? []).map((m) => ({
                  value: m.userId,
                  label: m.name,
                })),
                ...(issue.assigneeId &&
                members.data &&
                !members.data.some((m) => m.userId === issue.assigneeId)
                  ? [
                      {
                        value: issue.assigneeId,
                        label: issue.assigneeName ?? "Former member",
                      },
                    ]
                  : []),
              ]}
            />
          </PropertyRow>
          {members.isError && (
            <p role="alert" className="issue-properties-error">
              Could not load members.{" "}
              <Button variant="plain" onClick={() => void members.refetch()}>
                Retry
              </Button>
            </p>
          )}
          <PropertyRow label="Agent">
            <Select
              variant="ghost"
              aria-label="Delegate agent"
              icon={<AgentsIcon />}
              disabled={!canWrite || command.pending}
              value={issue.delegateAgentId ?? ""}
              onValueChange={(value) =>
                void update({ delegateAgentId: value || null })
              }
              options={[
                { value: "", label: "No agent" },
                ...items
                  .filter((v) => v.definition.kind === "agent")
                  .map((v) => ({ value: v.id, label: v.definition.name })),
              ]}
            />
          </PropertyRow>
          <PropertyRow label="Projects">
            <MultiSelect
              variant="pill"
              aria-label="Projects"
              placeholder="No project"
              icon={<ProjectsIcon />}
              disabled={!canWrite || command.pending}
              value={issue.projectIds}
              onValueChange={(value) => void update({ projectIds: value })}
              options={items
                .filter((v) => v.definition.kind === "project")
                .map((v) => ({ value: v.id, label: v.definition.name }))}
            />
          </PropertyRow>
          <h2 className="issue-properties-section">Tags</h2>
          {items
            .filter((v) => v.definition.kind === "tag_group")
            .sort((a, b) =>
              a.definition.kind === "tag_group" &&
              b.definition.kind === "tag_group"
                ? a.definition.order - b.definition.order
                : 0,
            )
            .map((group) => {
              const values = items.filter(
                (v) =>
                  v.definition.kind === "tag" &&
                  v.definition.groupId === group.id,
              );
              const selected = issue.tagIds.filter((id) =>
                values.some((v) => v.id === id),
              );
              const others = issue.tagIds.filter(
                (id) => !selected.includes(id),
              );
              return (
                <PropertyRow key={group.id} label={group.definition.name}>
                  {group.definition.kind === "tag_group" &&
                  group.definition.exclusive ? (
                    <Select
                      variant="ghost"
                      aria-label={`${group.definition.name} tag`}
                      placeholder="None"
                      disabled={!canWrite || command.pending}
                      value={selected[0] ?? ""}
                      options={[
                        { value: "", label: "None" },
                        ...values.map((v) => ({
                          value: v.id,
                          label: v.definition.name,
                          icon: <TagIcon item={v} />,
                        })),
                      ]}
                      onValueChange={(value) =>
                        void tags([...others, ...(value ? [value] : [])])
                      }
                    />
                  ) : (
                    <MultiSelect
                      variant="pill"
                      aria-label={`${group.definition.name} tags`}
                      placeholder="None"
                      disabled={!canWrite || command.pending}
                      value={selected}
                      options={values.map((v) => ({
                        value: v.id,
                        label: v.definition.name,
                      }))}
                      onValueChange={(value) =>
                        void tags([...others, ...value])
                      }
                    />
                  )}
                </PropertyRow>
              );
            })}
        </aside>
      </div>
      {editing && (
        <IssueEditor issue={issue} onClose={() => setEditing(false)} />
      )}
    </section>
  );
}
/** A label/value row of the properties sidebar; the value control is the hover target. */
function PropertyRow({
  label,
  shortcut,
  children,
}: {
  label: string;
  shortcut?: string;
  children: ReactNode;
}) {
  return (
    <div className="property-row">
      <span className="property-label">{label}</span>
      <div className="property-value">{children}</div>
      {shortcut && <kbd>{shortcut}</kbd>}
    </div>
  );
}
const RUNS_COLLAPSED = 3;
/** One compact line per run; steps and graph live on the run page. */
function IssueRunRow({ run }: { run: Run }) {
  const query = useRun(run.id),
    configuration = useConfiguration();
  const origin =
    run.origin.kind === "manual"
      ? "Manual"
      : (configuration.data?.items.find(
          (v) => run.origin.kind === "trigger" && v.id === run.origin.triggerId,
        )?.definition.name ?? "Trigger");
  return (
    <Link
      className="ui-row issue-run-row"
      to="/runs/$runId"
      params={{ runId: run.id }}
    >
      <RunStateIcon state={run.state} label={false} />
      <span className="issue-run-name">
        {query.data?.version.definition.name ??
          (query.isError ? "Workflow unavailable" : "Loading…")}
      </span>
      <span className="issue-run-meta">
        {runStateLabels[run.state]} · {origin}
      </span>
      <time title={run.createdAt.toLocaleString()}>
        {formatShortDate(run.createdAt)}
      </time>
    </Link>
  );
}
