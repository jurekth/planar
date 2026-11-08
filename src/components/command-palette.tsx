import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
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
  const actions = [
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
  ].filter((a) => a.label.toLowerCase().includes(search.toLowerCase()));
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
