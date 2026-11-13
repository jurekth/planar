import { Form } from "@newfront/ui/components/primitives";
import { Disclosure } from "@newfront/ui/components/primitives";
import { WorkflowInvocation } from "@/features/automation/workflow-invocation";
import { RunSummary } from "@/features/automation/run-view";
import { useEffect, useState, type FormEvent } from "react";
import {
  UserIdSchema,
  IssueIdSchema,
  issueStatusLabels,
  IssueStatusSchema,
  type IssueId,
} from "@newfront/domain";
import type { Issue } from "@/utils/orpc";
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
import { CommandError, TagPicker, TagLabel, TagIcon } from "./shared";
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
    [workflowId, setWorkflowId] = useState("");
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
      const label = { l: "Tags", s: "Status", a: "Assignee" }[
        e.key.toLowerCase()
      ];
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
        title={`Issue ${issue.id.slice(0, 8)}`}
        actions={
          canWrite && (
            <Button variant="ghost" onClick={() => setEditing(true)}>
              Edit issue
            </Button>
          )
        }
      />
      <div className="issue-detail">
        <article className="issue-main">
          <CommandError error={command.error} />
          <h1>{issue.title}</h1>
          <p className="preserve-lines">
            {issue.description || "No description"}
          </p>
          {issue.acceptanceCriteria && (
            <>
              <h2>Acceptance criteria</h2>
              <p className="preserve-lines">{issue.acceptanceCriteria}</p>
            </>
          )}
          <section className="issue-workflows">
            <h2>Workflows</h2>
            {runs.map((run) => (
              <RunSummary key={run.id} run={run} />
            ))}
            {!runs.length && <p className="product-note">No workflow runs</p>}
            {canWrite && (
              <div className="inline-controls">
                <Select
                  aria-label="Workflow"
                  value={workflowId}
                  onValueChange={setWorkflowId}
                  options={[
                    { value: "", label: "Choose workflow" },
                    ...workflows.map((v) => ({
                      value: v.id,
                      label: v.definition.name,
                      icon: <TagIcon item={v} />,
                    })),
                  ]}
                />
                {(() => {
                  const selected = workflows.find((w) => w.id === workflowId);
                  return selected ? (
                    <WorkflowInvocation
                      key={selected.id}
                      item={selected}
                      issueId={issue.id}
                    />
                  ) : (
                    <Button variant="outline" disabled>
                      Run workflow
                    </Button>
                  );
                })()}
              </div>
            )}
          </section>
          <h2>Activity</h2>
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
                <article className="issue-activity" key={entry.data.id}>
                  <span>
                    {members.data?.find((m) => m.userId === entry.data.actorId)
                      ?.name ?? entry.data.actorId}{" "}
                    {entry.data.effect} <strong>{entry.data.tagName}</strong>
                  </span>
                  <small>
                    {entry.data.source} ·{" "}
                    {new Date(entry.data.createdAt).toLocaleString()}
                  </small>
                  {(entry.data.triggerId ||
                    entry.data.runId ||
                    entry.data.agentId) && (
                    <Disclosure title={<>Origin</>}>
                      <p>
                        Trigger: {entry.data.triggerId ?? "None"} · Run:{" "}
                        {entry.data.runId ?? "None"} · Agent:{" "}
                        {entry.data.agentId ?? "None"}
                      </p>
                    </Disclosure>
                  )}
                </article>
              ) : (
                <article className="issue-comment" key={entry.data.id}>
                  <div>
                    <strong>{entry.data.authorName}</strong>
                    <time>
                      {new Date(entry.data.createdAt).toLocaleString()}
                    </time>
                  </div>
                  {entry.data.kind === "feedback" && <small>Feedback</small>}
                  <p className="preserve-lines">{entry.data.body}</p>
                </article>
              ),
            )}
          {canWrite && (
            <Form className="product-form" onSubmit={comment}>
              <Textarea
                aria-label="Comment"
                placeholder="Leave a comment…"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                required
                maxLength={20000}
                rows={3}
              />
              <div className="inline-controls">
                <Select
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
        </article>
        <aside className="issue-properties">
          <h2>Properties</h2>
          <label>
            Status <kbd>S</kbd>
            <Select
              aria-label="Status"
              disabled={!canWrite || command.pending}
              value={issue.status}
              onValueChange={(value) =>
                void update({ status: IssueStatusSchema.parse(value) })
              }
              options={IssueStatusSchema.options.map((value) => ({
                value,
                label: issueStatusLabels[value],
              }))}
            />
          </label>
          <label>
            Assignee <kbd>A</kbd>
            <Select
              aria-label="Assignee"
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
          </label>
          {members.isError && (
            <p role="alert">
              Could not load members.{" "}
              <Button variant="plain" onClick={() => void members.refetch()}>
                Retry
              </Button>
            </p>
          )}
          <label>
            Delegate agent
            <Select
              aria-label="Delegate agent"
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
          </label>
          <label>
            Projects
            <MultiSelect
              aria-label="Projects"
              placeholder="No project"
              disabled={!canWrite || command.pending}
              value={issue.projectIds}
              onValueChange={(value) => void update({ projectIds: value })}
              options={items
                .filter((v) => v.definition.kind === "project")
                .map((v) => ({ value: v.id, label: v.definition.name }))}
            />
          </label>
          <hr />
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
              return (
                <label key={group.id}>
                  {group.definition.name}
                  {group.definition.kind === "tag_group" &&
                  group.definition.exclusive ? (
                    <Select
                      aria-label={`${group.definition.name} tag`}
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
                        void tags([
                          ...issue.tagIds.filter(
                            (id) => !selected.includes(id),
                          ),
                          ...(value ? [value] : []),
                        ])
                      }
                    />
                  ) : (
                    <MultiSelect
                      aria-label={`${group.definition.name} tags`}
                      disabled={!canWrite || command.pending}
                      value={selected}
                      options={values.map((v) => ({
                        value: v.id,
                        label: v.definition.name,
                        icon: <TagIcon item={v} />,
                      }))}
                      onValueChange={(value) =>
                        void tags([
                          ...issue.tagIds.filter(
                            (id) => !selected.includes(id),
                          ),
                          ...value,
                        ])
                      }
                    />
                  )}
                </label>
              );
            })}
          <div className="issue-tags">
            {issue.tagIds.map((id) => {
              const item = items.find((v) => v.id === id);
              return item ? <TagLabel key={id} item={item} /> : null;
            })}
          </div>
          <TagPicker
            items={items}
            value={issue.tagIds}
            disabled={!canWrite || command.pending}
            onChange={(value) => void tags(value)}
          />
        </aside>
      </div>
      {editing && (
        <IssueEditor issue={issue} onClose={() => setEditing(false)} />
      )}
    </section>
  );
}
