import { ToggleGroup, Toggle } from "@newfront/ui/components/primitives";
import { Form } from "@newfront/ui/components/primitives";
import { Checkbox } from "@newfront/ui/components/checkbox";
import { tagDisplayName } from "@/lib/tags";
import { MultiSelect } from "@newfront/ui/components/multi-select";
import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { EmptyState } from "@newfront/ui/components/presentation";
import { CircleDot, Plus } from "lucide-react";
import {
  CreateIssueSchema,
  RepositoryIdSchema,
  type IssueScope,
} from "@newfront/domain";
import type { Issue } from "@/utils/orpc";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import { Select } from "@newfront/ui/components/select";
import { Dialog } from "@newfront/ui/components/dialog";
import { PageLoading, QueryFailure } from "@/components/page-state";
import {
  ViewHeader,
  ListToolbar,
  DisplayOptions,
  GroupHeading,
} from "@/components/view-layout";
import { useProductWorkspace } from "@/features/workspace";
import { client } from "@/utils/orpc";
import { useOverview, useIssues, useCommand, useConfiguration } from "./data";
import { IssueRows, CommandError } from "./shared";
export function IssuesPage({ mine = false }: { mine?: boolean }) {
  const query = useIssues(),
    { workspace, identity } = useProductWorkspace(),
    configuration = useConfiguration();
  const [search, setSearch] = useState(""),
    [state, setState] = useState("active"),
    [create, setCreate] = useState(false),
    [filterTags, setFilterTags] = useState<string[]>([]),
    [groupBy, setGroupBy] = useState("status"),
    [showTags, setShowTags] = useState(true);
  if (query.isPending) return <PageLoading label="Loading issues" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const rows = query.data.items.filter(
    (issue) =>
      `${issue.title} ${issue.description}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!mine || issue.assigneeId === identity.id) &&
      filterTags.every((id) => issue.tagIds.includes(id)) &&
      (state === "all" ||
        (state === "done"
          ? ["done", "canceled"].includes(issue.status)
          : !["done", "canceled"].includes(issue.status))),
  );
  return (
    <section>
      <ViewHeader
        title={mine ? "My issues" : "Issues"}
        actions={
          workspace.role !== "viewer" && (
            <Button onClick={() => setCreate(true)}>
              <Plus size={16} />
              New issue
            </Button>
          )
        }
      />
      <ListToolbar
        search={search}
        onSearch={setSearch}
        searchLabel="Filter issues"
        trailing={
          <DisplayOptions>
            <label className="checkbox-row">
              <Checkbox
                checked={showTags}
                onCheckedChange={(checked) => setShowTags(checked)}
              />
              Show tags
            </label>
            <label>
              Group by
              <Select
                aria-label="Group issues by"
                value={groupBy}
                onValueChange={setGroupBy}
                options={[
                  { value: "", label: "None" },
                  { value: "status", label: "Status" },
                  ...(configuration.data?.items ?? [])
                    .filter((v) => v.definition.kind === "tag_group")
                    .map((v) => ({
                      value: v.id,
                      label: tagDisplayName(v, configuration.data?.items ?? []),
                    })),
                ]}
              />
            </label>
          </DisplayOptions>
        }
      >
        {
          <ToggleGroup
            aria-label="Issue status"
            value={[state]}
            onValueChange={(values) => {
              if (values[0]) setState(values[0]);
            }}
          >
            {[
              { value: "active", label: "Open" },
              { value: "done", label: "Done" },
              { value: "all", label: "All issues" },
            ].map((option) => (
              <Toggle key={option.value} value={option.value}>
                {option.label}
              </Toggle>
            ))}
          </ToggleGroup>
        }
        <MultiSelect
          aria-label="Filter by tags"
          placeholder="Tags"
          value={filterTags}
          onValueChange={setFilterTags}
          options={(configuration.data?.items ?? [])
            .filter((v) => v.definition.kind === "tag")
            .map((v) => ({
              value: v.id,
              label: tagDisplayName(v, configuration.data?.items ?? []),
            }))}
        />
      </ListToolbar>
      {!groupBy ? (
        <IssueRows
          issues={rows}
          configuration={configuration.data?.items}
          showTags={showTags}
        />
      ) : groupBy === "status" ? (
        ["backlog", "active", "done", "canceled"].map((status) => {
          const grouped = rows.filter((v) => v.status === status);
          return grouped.length ? (
            <div key={status}>
              <GroupHeading
                title={status[0]!.toUpperCase() + status.slice(1)}
                count={grouped.length}
              />
              <IssueRows
                issues={grouped}
                configuration={configuration.data?.items}
                showTags={showTags}
              />
            </div>
          ) : null;
        })
      ) : (
        [
          ...(configuration.data?.items ?? [])
            .filter(
              (v) =>
                v.definition.kind === "tag" && v.definition.groupId === groupBy,
            )
            .map((v) => ({ id: v.id, name: v.definition.name })),
          { id: "", name: "No tag" },
        ].map((tag) => {
          const values = (configuration.data?.items ?? [])
            .filter(
              (v) =>
                v.definition.kind === "tag" && v.definition.groupId === groupBy,
            )
            .map((v) => v.id);
          const grouped = rows.filter((v) =>
            tag.id
              ? v.tagIds.includes(tag.id)
              : !v.tagIds.some((id) => values.includes(id)),
          );
          return grouped.length ? (
            <div key={tag.id}>
              <GroupHeading title={tag.name} count={grouped.length} />
              <IssueRows
                issues={grouped}
                configuration={configuration.data?.items}
                showTags={showTags}
              />
            </div>
          ) : null;
        })
      )}
      {!rows.length && (
        <EmptyState
          icon={<CircleDot size={28} />}
          title="No issues in this view"
          action={
            workspace.role !== "viewer" ? (
              <Button variant="outline" onClick={() => setCreate(true)}>
                New issue
              </Button>
            ) : undefined
          }
        />
      )}
      {create && <IssueEditor onClose={() => setCreate(false)} />}
    </section>
  );
}
export function IssueEditor({
  issue,
  initialProjectIds = [],
  onClose,
}: {
  issue?: Issue;
  initialProjectIds?: string[];
  onClose: () => void;
}) {
  const { workspace } = useProductWorkspace(),
    command = useCommand(),
    navigate = useNavigate(),
    overview = useOverview();
  const [title, setTitle] = useState(issue?.title ?? ""),
    [description, setDescription] = useState(issue?.description ?? ""),
    [criteria, setCriteria] = useState(issue?.acceptanceCriteria ?? ""),
    [scopeKind, setScopeKind] = useState<string>(
      issue?.scope.kind ?? "workspace",
    ),
    [repositoryIds, setRepositoryIds] = useState<string[]>(
      issue?.scope.kind === "repositories" ? issue.scope.repositoryIds : [],
    ),
    [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    const scope: IssueScope =
      scopeKind === "workspace"
        ? { kind: "workspace" }
        : {
            kind: "repositories",
            repositoryIds: repositoryIds.map((id) =>
              RepositoryIdSchema.parse(id),
            ),
          };
    const parsed = CreateIssueSchema.safeParse({
      organisationId: workspace.organisation.id,
      title,
      description,
      acceptanceCriteria: criteria,
      status: issue?.status ?? "backlog",
      assigneeId: issue?.assigneeId ?? null,
      delegateAgentId: issue?.delegateAgentId ?? null,
      projectIds: issue?.projectIds ?? initialProjectIds,
      tagIds: issue?.tagIds ?? [],
      scope,
      idempotencyKey: crypto.randomUUID(),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your issue.");
      return;
    }
    const result = await command.run(
      JSON.stringify({ title, description, criteria, scope }),
      (idempotencyKey) =>
        issue
          ? client.issues.update({
              issueId: issue.id,
              expectedVersion: issue.version,
              title,
              description,
              acceptanceCriteria: criteria,
              status: issue.status,
              assigneeId: issue.assigneeId,
              delegateAgentId: issue.delegateAgentId,
              projectIds: issue.projectIds,
              scope,
              idempotencyKey,
            })
          : client.issues.create({ ...parsed.data, idempotencyKey }),
    );
    if (result) {
      onClose();
      await navigate({ to: "/issue/$issueId", params: { issueId: result.id } });
    }
  }
  return (
    <Dialog
      title={issue ? "Edit issue" : "New issue"}
      onClose={onClose}
      className="product-dialog issue-composer"
    >
      <Form onSubmit={submit} className="product-form">
        <label>
          Title
          <Input
            variant="title"
            autoFocus
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What should be different?"
          />
        </label>
        <label>
          Desired outcome
          <Textarea
            rows={4}
            maxLength={20000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the work, wherever it needs to happen."
          />
        </label>
        <label>
          Acceptance criteria
          <Textarea
            rows={3}
            maxLength={20000}
            value={criteria}
            onChange={(e) => setCriteria(e.target.value)}
            placeholder="How will you know the work is ready?"
          />
        </label>
        <label>
          Agent context
          <Select
            aria-label="Agent context"
            value={scopeKind}
            onValueChange={setScopeKind}
            options={[
              { value: "workspace", label: "Whole workspace" },
              { value: "repositories", label: "Choose repositories" },
            ]}
          />
        </label>
        <p className="product-note">
          Agents can work across repositories. Context helps focus an issue; it
          does not create a project or access boundary.
        </p>
        {scopeKind === "repositories" && (
          <fieldset className="source-choices">
            <legend>Repositories for this issue</legend>
            {overview.data?.repositories.map((source) => (
              <label key={source.id}>
                <Checkbox
                  checked={repositoryIds.includes(source.id)}
                  onCheckedChange={(checked) =>
                    setRepositoryIds((ids) =>
                      checked
                        ? [...ids, source.id]
                        : ids.filter((id) => id !== source.id),
                    )
                  }
                />
                {source.name}
              </label>
            ))}
            {!overview.data?.repositories.length && (
              <p>
                No repositories yet. Use whole workspace context to start a
                issue.
              </p>
            )}
          </fieldset>
        )}
        <CommandError error={error || command.error} />
        <Button type="submit" disabled={command.pending}>
          {command.pending
            ? "Saving…"
            : issue
              ? "Save changes"
              : "Create issue"}
        </Button>
      </Form>
    </Dialog>
  );
}
