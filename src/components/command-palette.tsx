import { useWorkspace } from "@/mocks/workspace-store";
import { policies } from "@/mocks/workspace";
import { matchesApprover } from "@/lib/permissions";
import { queueAutomation, makeTestRun } from "@/lib/run-commands";
import { validateWorkflow } from "@/lib/workflow";
import { useQuery } from "@tanstack/react-query";
import {
  Link,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Bot,
  CircleDot,
  FolderKanban,
  Search,
  Server,
  SquarePen,
} from "lucide-react";
import { api } from "@/api/client";
import { issuesQuery } from "@/api/issues";
import { Dialog } from "./dialog";
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const workspace = useWorkspace();
  const routeSearch = useSearch({ strict: false });
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const params = useParams({ strict: false });
  const projects = useQuery({
    queryKey: ["repositories"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/user/repos", {
        params: { query: { limit: 50, order_by: "recentupdate" } },
        signal,
      });
      if (!response.ok || error || !data)
        throw Error("Could not load projects.");
      return data;
    },
    retry: 1,
  });
  const owner = params.owner || projects.data?.[0]?.owner?.login || "";
  const repo = params.repo || projects.data?.[0]?.name || "";
  const issues = useQuery({
    ...issuesQuery(owner, repo, "open"),
    enabled: !!owner && !!repo,
  });
  const editable = workspace.mock && workspace.currentUser.role !== "Viewer";
  const teamAllowed = (id: string) =>
    workspace.currentUser.role === "Admin" ||
    workspace.currentUser.teamIds.includes(id);
  const creationTeam =
    workspace.teamId === "all"
      ? workspace.currentUser.teamIds[0] || "platform"
      : workspace.teamId;
  const canCreate = editable && teamAllowed(creationTeam);
  const commandDefinition = routeSearch.version
    ? workspace.versions.find(
        (v) =>
          v.workflowId === params.workflowId &&
          v.version === routeSearch.version,
      )?.definition
    : workspace.workflows.find((w) => w.id === params.workflowId);
  const actions = [
    {
      label: "Go to workflows",
      Icon: Bot,
      run: () => void navigate({ to: "/workflows" }),
    },
    {
      label: "Go to automations",
      Icon: Bot,
      run: () => void navigate({ to: "/automations" }),
    },
    {
      label: "Go to attention",
      Icon: CircleDot,
      run: () => void navigate({ to: "/attention" }),
    },
    ...(editable
      ? [
          {
            label: "Create workflow",
            Icon: SquarePen,
            run: () => {
              const template = workspace.workflows.find(
                (w) => w.teamId === creationTeam && w.status === "published",
              );
              if (template) {
                const id = crypto.randomUUID();
                workspace.setWorkflows((ws) => [
                  ...ws,
                  {
                    ...structuredClone(template),
                    id,
                    name: "New workflow",
                    status: "draft",
                  },
                ]);
                void navigate({
                  to: "/workflow/$workflowId",
                  params: { workflowId: id },
                });
              }
            },
          },
          {
            label: "Create automation",
            Icon: SquarePen,
            run: () => {
              const template = workspace.automations.find(
                (a) => a.teamId === creationTeam,
              );
              if (template) {
                const id = crypto.randomUUID();
                workspace.setAutomations((as) => [
                  ...as,
                  {
                    ...structuredClone(template),
                    id,
                    name: "New automation",
                    trigger: { type: "manual", parameters: {} },
                    budget: { ...template.budget, spent: 0, runs: 0 },
                  },
                ]);
                void navigate({
                  to: "/automation/$automationId",
                  params: { automationId: id },
                });
              }
            },
          },
          {
            label: "Claim next unassigned item",
            Icon: CircleDot,
            run: () => {
              const item = workspace.attention
                .filter(
                  (i) =>
                    i.status === "waiting" &&
                    (workspace.teamId === "all" ||
                      i.teamId === workspace.teamId) &&
                    !i.routing.ownerId &&
                    workspace.currentUser.teamIds.includes(i.teamId) &&
                    i.routing.eligible.some((a) =>
                      matchesApprover(workspace.currentUser, a),
                    ),
                )
                .sort(
                  (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
                )[0];
              if (item) {
                workspace.setAttention((items) =>
                  items.map((i) =>
                    i.id === item.id
                      ? {
                          ...i,
                          routing: { ...i.routing, ownerId: workspace.userId },
                        }
                      : i,
                  ),
                );
                workspace.setActivities((events) => [
                  ...events,
                  {
                    id: crypto.randomUUID(),
                    actorId: workspace.userId,
                    actorKind: "human",
                    body: "Claimed this checkpoint",
                    at: new Date().toISOString(),
                    targetId: item.id,
                  },
                ]);
              }
              void navigate({ to: "/attention" });
            },
          },
        ]
      : []),
    ...workspace.teams.map((t) => ({
      label: `Switch team / Go to team: ${t.name}`,
      Icon: FolderKanban,
      run: () => {
        workspace.setTeamId(t.id);
        void navigate({ to: "/attention" });
      },
    })),
    ...workspace.workflows.flatMap((w) => [
      {
        label: `Open workflow: ${w.name}`,
        Icon: Bot,
        run: () =>
          void navigate({
            to: "/workflow/$workflowId",
            params: { workflowId: w.id },
          }),
      },
      ...(editable && teamAllowed(w.teamId)
        ? [
            {
              label: `Duplicate workflow: ${w.name}`,
              Icon: Bot,
              run: () => {
                const id = crypto.randomUUID();
                workspace.setWorkflows((ws) => [
                  ...ws,
                  {
                    ...structuredClone(w),
                    id,
                    name: `${w.name} copy`,
                    status: "draft",
                  },
                ]);
                void navigate({
                  to: "/workflow/$workflowId",
                  params: { workflowId: id },
                });
              },
            },
            ...(!validateWorkflow(
              w,
              policies.find((p) => p.id === w.policyId),
            ).some((i) => i.severity === "error") &&
            workspace.versions.some((v) => v.workflowId === w.id)
              ? [
                  {
                    label: `Run workflow (mock): ${w.name}`,
                    Icon: Bot,
                    run: () => {
                      const version = workspace.versions
                        .filter((v) => v.workflowId === w.id)
                        .sort((a, b) => b.version - a.version)[0]!;
                      const run = makeTestRun(
                        version.definition,
                        version.version,
                      );
                      workspace.setWorkflowRuns((rs) => [...rs, run]);
                      void navigate({
                        to: "/workflow-run/$runId",
                        params: { runId: run.id },
                      });
                    },
                  },
                ]
              : []),
          ]
        : []),
    ]),
    ...workspace.automations
      .filter((a) => editable && teamAllowed(a.teamId))
      .flatMap((a) => [
        {
          label: `Run automation now (mock): ${a.name}`,
          Icon: Bot,
          run: () => {
            const result = queueAutomation(
              a,
              workspace.paused,
              workspace.automationRuns,
              workspace.versions,
              policies.find((p) => p.id === a.policyId),
            );
            workspace.setAutomationRuns((rs) => [...rs, result.record]);
            if (result.workflowRun) {
              workspace.setWorkflowRuns((rs) => [...rs, result.workflowRun!]);
              workspace.setAutomations((as) =>
                as.map((x) =>
                  x.id === a.id
                    ? { ...x, budget: { ...x.budget, runs: x.budget.runs + 1 } }
                    : x,
                ),
              );
            }
            void navigate({
              to: "/automation/$automationId",
              params: { automationId: a.id },
            });
          },
        },
        {
          label: `Pause automation: ${a.name}`,
          Icon: Bot,
          run: () =>
            workspace.setAutomations((as) =>
              as.map((x) => (x.id === a.id ? { ...x, status: "paused" } : x)),
            ),
        },
      ]),
    ...(params.workflowId
      ? [
          ...(editable && !routeSearch.version
            ? [
                {
                  label: "Add node",
                  Icon: SquarePen,
                  run: () =>
                    window.dispatchEvent(
                      new CustomEvent("ayumi-workflow-command", {
                        detail: { type: "add" },
                      }),
                    ),
                },
              ]
            : []),
          ...(commandDefinition?.nodes || []).map((n) => ({
            label: `Go to node: ${n.name}`,
            Icon: CircleDot,
            run: () =>
              window.dispatchEvent(
                new CustomEvent("ayumi-workflow-command", {
                  detail: { type: "goto", id: n.id },
                }),
              ),
          })),
        ]
      : []),
    {
      label: "All projects",
      Icon: FolderKanban,
      run: () => void navigate({ to: "/" }),
    },
    {
      label: "Agent runs",
      Icon: Bot,
      run: () => void navigate({ to: "/pipeline", search: { tab: "runs" } }),
    },
    {
      label: "Deployments",
      Icon: Server,
      run: () =>
        void navigate({ to: "/pipeline", search: { tab: "deployments" } }),
    },
    ...(owner && repo
      ? [
          {
            label: "Create issue",
            Icon: SquarePen,
            run: () =>
              void navigate({
                to: "/$owner/$repo/issues/new",
                params: { owner, repo },
              }),
          },
        ]
      : []),
  ].filter(
    (a) =>
      a.label.toLowerCase().includes(search.toLowerCase()) &&
      (!["Create workflow", "Create automation"].includes(a.label) ||
        canCreate),
  );
  const matches = projects.data?.filter((p) =>
    `${p.name} ${p.owner?.login} ${p.description || ""}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const issueMatches = search
    ? issues.data?.filter(
        (i) =>
          !i.pull_request &&
          `${i.title} #${i.number}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      )
    : [];
  useEffect(() => setActive(0), [search]);
  useEffect(() => {
    container.current
      ?.querySelectorAll<HTMLElement>("[data-command]")
      [active]?.scrollIntoView({ block: "nearest" });
  }, [active]);
  let index = 0;
  return (
    <Dialog
      title="Search and commands"
      onClose={onClose}
      className="command-dialog"
    >
      <div className="command-input">
        <Search />
        <input
          autoFocus
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search projects, issues or commands…"
          aria-label="Search commands"
          role="combobox"
          aria-expanded="true"
          aria-controls="command-results"
          aria-activedescendant={`command-${active}`}
          onKeyDown={(e) => {
            const commands =
              container.current?.querySelectorAll<HTMLElement>(
                "[data-command]",
              );
            const length = commands?.length || 0;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setActive(
                (a) =>
                  (a + (e.key === "ArrowDown" ? 1 : -1) + length) %
                  Math.max(length, 1),
              );
            }
            if (e.key === "Enter") {
              e.preventDefault();
              commands?.[active]?.click();
            }
          }}
        />
        <kbd>Esc</kbd>
      </div>
      <div
        ref={container}
        id="command-results"
        role="listbox"
        className="command-results"
      >
        {actions.length > 0 && <p className="menu-label">Commands</p>}
        {actions.map((a) => {
          const n = index++;
          return (
            <button
              key={a.label}
              id={`command-${n}`}
              data-command
              role="option"
              aria-selected={active === n}
              onMouseMove={() => setActive(n)}
              onClick={() => {
                a.run();
                onClose();
              }}
            >
              <a.Icon />
              {a.label}
            </button>
          );
        })}
        <p className="menu-label">Projects</p>
        {projects.isPending ? (
          <p className="menu-message" role="status">
            Loading projects…
          </p>
        ) : projects.isError ? (
          <button onClick={() => void projects.refetch()}>
            Search unavailable. Retry
          </button>
        ) : (
          matches?.map((p) => {
            if (!p.owner?.login || !p.name) return null;
            const n = index++;
            return (
              <Link
                key={p.id}
                id={`command-${n}`}
                data-command
                role="option"
                aria-selected={active === n}
                onMouseMove={() => setActive(n)}
                to="/$owner/$repo"
                params={{ owner: p.owner.login, repo: p.name }}
                onClick={onClose}
              >
                <FolderKanban />
                <span>
                  {p.name}
                  <small>{p.owner.login}</small>
                </span>
              </Link>
            );
          })
        )}
        {search && owner && repo && (
          <>
            <p className="menu-label">Open issues in {repo}</p>
            {issues.isPending ? (
              <p className="menu-message">Loading issues…</p>
            ) : issues.isError ? (
              <button onClick={() => void issues.refetch()}>
                Could not search issues. Retry
              </button>
            ) : (
              issueMatches?.map((issue) => {
                const n = index++;
                return (
                  <Link
                    key={issue.id}
                    id={`command-${n}`}
                    data-command
                    role="option"
                    aria-selected={active === n}
                    onMouseMove={() => setActive(n)}
                    to="/$owner/$repo/issues/$number"
                    params={{ owner, repo, number: String(issue.number) }}
                    onClick={onClose}
                  >
                    <CircleDot />
                    <span>
                      {issue.title}
                      <small>#{issue.number}</small>
                    </span>
                  </Link>
                );
              })
            )}
          </>
        )}
        {index === 0 && !projects.isPending && !issues.isPending && (
          <p className="menu-message">No results for “{search}”</p>
        )}
      </div>
      <footer className="command-footer">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> Navigate
        </span>
        <span>
          <kbd>↵</kbd> Open
        </span>
      </footer>
    </Dialog>
  );
}
