import { IssueStatusIcon } from "@newfront/ui/components/indicators";
import { Toggle, ToggleGroup } from "@newfront/ui/components/primitives";
import { Checkbox } from "@newfront/ui/components/checkbox";
import { tagDisplayName } from "@/lib/tags";
import { MultiSelect } from "@newfront/ui/components/multi-select";
import { PropertyChip } from "@newfront/ui/components/property-chip";
import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { EmptyState } from "@newfront/ui/components/presentation";
import {
  AgentsIcon,
  IssuesIcon,
  LabelIcon,
  ListIcon,
  PlusIcon,
  ProjectsIcon,
  RepositoriesIcon,
  UserIcon,
} from "@newfront/ui/components/icons";
import {
  CreateIssueSchema,
  IssueStatusSchema,
  RepositoryIdSchema,
  issueStatusLabels,
  type IssueScope,
} from "@newfront/domain";
import type { Issue } from "@/utils/orpc";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import { Select } from "@newfront/ui/components/select";
import {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogForm,
  DialogProperties,
  DialogToggle,
} from "@newfront/ui/components/dialog";
import { PageLoading, QueryFailure } from "@/components/page-state";
import {
  ViewHeader,
  ListToolbar,
  DisplayOptions,
  GroupHeading,
} from "@/components/view-layout";
import { useProductWorkspace } from "@/features/workspace";
import { client } from "@/utils/orpc";
import {
  useOverview,
  useIssues,
  useCommand,
  useConfiguration,
  useMembers,
} from "./data";
import { IssueRows, CommandError, StatusIcon } from "./shared";
export function IssuesPage({ mine = false }: { mine?: boolean }) {
  const query = useIssues(),
    { workspace, identity } = useProductWorkspace(),
    configuration = useConfiguration();
  const [search, setSearch] = useState(""),
    [state, setState] = useState("active"),
    [create, setCreate] = useState(false),
    [filterTags, setFilterTags] = useState<string[]>([]),
    [groupBy, setGroupBy] = useState("status"),
    [showTags, setShowTags] = useState(true),
    [sort, setSort] = useState<"updated" | "created" | "title">("updated");
  if (query.isPending) return <PageLoading label="Loading issues" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const sorters = {
    updated: (a: Issue, b: Issue) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    created: (a: Issue, b: Issue) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    title: (a: Issue, b: Issue) => a.title.localeCompare(b.title),
  };
  const rows = query.data.items
    .filter(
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
    )
    .sort(sorters[sort]);
  return (
    <section>
      <ViewHeader
        title={mine ? "My issues" : "Issues"}
        actions={
          workspace.role !== "viewer" && (
            <Button onClick={() => setCreate(true)}>
              <PlusIcon size={16} />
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
              Order by
              <Select
                aria-label="Order issues by"
                value={sort}
                onValueChange={(value) =>
                  setSort(value as "updated" | "created" | "title")
                }
                options={[
                  { value: "updated", label: "Last updated" },
                  { value: "created", label: "Created" },
                  { value: "title", label: "Title" },
                ]}
              />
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
          variant="pill"
          icon={<LabelIcon />}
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
              >
                <StatusIcon status={status as Issue["status"]} />
              </GroupHeading>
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
          icon={<IssuesIcon size={28} />}
          title="No issues in this view"
          action={
            workspace.role !== "viewer" ? (
              <Button variant="secondary" onClick={() => setCreate(true)}>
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
    overview = useOverview(),
    configuration = useConfiguration(),
    members = useMembers(),
    items = configuration.data?.items ?? [];
  const [title, setTitle] = useState(issue?.title ?? ""),
    [description, setDescription] = useState(issue?.description ?? ""),
    [criteria, setCriteria] = useState(issue?.acceptanceCriteria ?? ""),
    [criteriaOpen, setCriteriaOpen] = useState(!!issue?.acceptanceCriteria),
    [status, setStatus] = useState<Issue["status"]>(issue?.status ?? "backlog"),
    [assigneeId, setAssigneeId] = useState(issue?.assigneeId ?? ""),
    [delegateAgentId, setDelegateAgentId] = useState(
      issue?.delegateAgentId ?? "",
    ),
    [projectIds, setProjectIds] = useState<string[]>(
      issue?.projectIds ?? initialProjectIds,
    ),
    [tagIds, setTagIds] = useState<string[]>(issue?.tagIds ?? []),
    // An empty selection means the agent may use the whole workspace.
    [repositoryIds, setRepositoryIds] = useState<string[]>(
      issue?.scope.kind === "repositories" ? issue.scope.repositoryIds : [],
    ),
    [createMore, setCreateMore] = useState(false),
    [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const scope: IssueScope = repositoryIds.length
      ? {
          kind: "repositories",
          repositoryIds: repositoryIds.map((id) =>
            RepositoryIdSchema.parse(id),
          ),
        }
      : { kind: "workspace" };
    const parsed = CreateIssueSchema.safeParse({
      organisationId: workspace.organisation.id,
      title,
      description,
      acceptanceCriteria: criteria,
      status,
      assigneeId: assigneeId || null,
      delegateAgentId: delegateAgentId || null,
      projectIds,
      tagIds,
      scope,
      idempotencyKey: crypto.randomUUID(),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your issue.");
      return;
    }
    const { tagIds: _tags, organisationId: _org, ...fields } = parsed.data;
    const result = await command.run(
      JSON.stringify(parsed.data, (key, value) =>
        key === "idempotencyKey" ? undefined : value,
      ),
      (idempotencyKey) =>
        issue
          ? client.issues.update({
              ...fields,
              issueId: issue.id,
              expectedVersion: issue.version,
              idempotencyKey,
            })
          : client.issues.create({ ...parsed.data, idempotencyKey }),
    );
    if (!result) return;
    if (createMore && !issue) {
      setTitle("");
      setDescription("");
      setCriteria("");
      return;
    }
    onClose();
    await navigate({ to: "/issue/$issueId", params: { issueId: result.id } });
  }
  const byKind = (kind: string) =>
    items.filter((item) => item.definition.kind === kind);
  return (
    <Dialog
      variant="compose"
      context="Workspace"
      title={issue ? "Edit issue" : "New issue"}
      onClose={onClose}
    >
      <DialogForm onSubmit={submit}>
        <DialogBody>
          <Input
            variant="title"
            data-autofocus
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Issue title"
            aria-label="Issue title"
          />
          <Textarea
            variant="plain"
            maxLength={20000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add description…"
            aria-label="Description"
          />
          {criteriaOpen && (
            <Textarea
              variant="plain"
              className="composer-criteria"
              maxLength={20000}
              value={criteria}
              onChange={(e) => setCriteria(e.target.value)}
              placeholder="Acceptance criteria: how will you know the work is ready?"
              aria-label="Acceptance criteria"
            />
          )}
          <CommandError error={error || command.error} />
        </DialogBody>
        <DialogProperties>
          <Select
            variant="pill"
            aria-label="Status"
            value={status}
            onValueChange={(value) => setStatus(IssueStatusSchema.parse(value))}
            options={IssueStatusSchema.options.map((value) => ({
              value,
              label: issueStatusLabels[value],
              icon: <IssueStatusIcon status={value} />,
            }))}
          />
          <Select
            variant="pill"
            aria-label="Assignee"
            placeholder="Assignee"
            icon={<UserIcon />}
            value={assigneeId}
            onValueChange={setAssigneeId}
            options={[
              { value: "", label: "Unassigned" },
              ...(members.data ?? []).map((m) => ({
                value: m.userId,
                label: m.name,
              })),
            ]}
          />
          {!issue && (
            <MultiSelect
              variant="pill"
              aria-label="Tags"
              placeholder="Tags"
              icon={<LabelIcon />}
              value={tagIds}
              onValueChange={setTagIds}
              options={byKind("tag").map((v) => ({
                value: v.id,
                label: tagDisplayName(v, items),
              }))}
            />
          )}
          <Select
            variant="pill"
            aria-label="Delegate agent"
            placeholder="Agent"
            icon={<AgentsIcon />}
            value={delegateAgentId}
            onValueChange={setDelegateAgentId}
            options={[
              { value: "", label: "No agent" },
              ...byKind("agent").map((v) => ({
                value: v.id,
                label: v.definition.name,
              })),
            ]}
          />
          <MultiSelect
            variant="pill"
            aria-label="Projects"
            placeholder="Projects"
            icon={<ProjectsIcon />}
            value={projectIds}
            onValueChange={setProjectIds}
            options={byKind("project").map((v) => ({
              value: v.id,
              label: v.definition.name,
            }))}
          />
          <MultiSelect
            variant="pill"
            aria-label="Repositories"
            placeholder="All repositories"
            icon={<RepositoriesIcon />}
            value={repositoryIds}
            onValueChange={setRepositoryIds}
            options={(overview.data?.repositories ?? []).map((r) => ({
              value: r.id,
              label: r.name,
            }))}
          />
          {!criteriaOpen && (
            <PropertyChip
              icon={<ListIcon />}
              onClick={() => setCriteriaOpen(true)}
            >
              Acceptance criteria
            </PropertyChip>
          )}
        </DialogProperties>
        <DialogFooter
          start={
            !issue && (
              <DialogToggle
                label="Create more"
                checked={createMore}
                onCheckedChange={setCreateMore}
              />
            )
          }
        >
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={command.pending}>
            {issue ? "Save" : "Create issue"}
          </Button>
        </DialogFooter>
      </DialogForm>
    </Dialog>
  );
}
