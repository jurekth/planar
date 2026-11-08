import { useEffect, useState, type CSSProperties } from "react";
import { WorkspaceControls } from "@/components/workspace-controls";
import { ToastRegion } from "@/components/toast";
import { CommandPalette } from "@/components/command-palette";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearch } from "@tanstack/react-router";
import {
  Settings2,
  Bot,
  CheckCheck,
  Server,
  Box,
  ChevronDown,
  CircleDot,
  Code2,
  Columns3,
  FolderKanban,
  GitCommitHorizontal,
  GitPullRequest,
  Layers3,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  Moon,
  RefreshCw,
  SquarePen,
} from "lucide-react";
import { api } from "@/api/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

function CurrentUser() {
  const user = useQuery({
    queryKey: ["current-user"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/user", { signal });
      if (!response.ok || error || !data)
        throw new Error("Couldn't load your profile.");
      return data;
    },
    staleTime: 60_000,
    retry: 1,
  });

  if (user.isPending) {
    return (
      <div
        role="status"
        aria-label="Loading your profile"
        className="flex items-center gap-2"
      >
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-4 w-16" />
      </div>
    );
  }

  if (user.isError) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <span className="current-user-label">Profile unavailable</span>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Retry loading your profile"
          onClick={() => void user.refetch()}
        >
          <RefreshCw aria-hidden="true" />
        </Button>
      </div>
    );
  }

  const username = user.data.login || "User";
  return (
    <div
      className="flex items-center gap-2"
      title={user.data.full_name || username}
    >
      <Avatar>
        <AvatarImage src={user.data.avatar_url} alt={`${username}'s avatar`} />
        <AvatarFallback>{username.slice(0, 2).toUpperCase()}</AvatarFallback>
      </Avatar>
      <span className="current-user-label max-w-32 truncate text-sm font-medium">
        {username}
      </span>
    </div>
  );
}

export function SiteHeader({ children }: { children: React.ReactNode }) {
  const params = useParams({ strict: false });
  const { ref } = useSearch({ strict: false });
  const repositories = useQuery({
    queryKey: ["repositories"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/user/repos", {
        params: { query: { limit: 50, order_by: "recentupdate" } },
        signal,
      });
      if (!response.ok || error || !data)
        throw new Error("Could not load projects.");
      return data;
    },
    retry: 1,
  });
  const owner = params.owner || repositories.data?.[0]?.owner?.login || "";
  const repo = params.repo || repositories.data?.[0]?.name || "";
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("ayumi-sidebar-collapsed") === "true",
  );
  const [width, setWidth] = useState(() =>
    Math.max(
      200,
      Math.min(330, Number(localStorage.getItem("ayumi-sidebar-width")) || 244),
    ),
  );
  const [search, setSearch] = useState(false);
  const [light, setLight] = useState(
    () => localStorage.getItem("ayumi-theme") !== "dark",
  );
  const [projectsOpen, setProjectsOpen] = useState(true);
  useEffect(() => {
    document.documentElement.classList.toggle("light", light);
    document.documentElement.classList.toggle("dark", !light);
    localStorage.setItem("ayumi-theme", light ? "light" : "dark");
    window.dispatchEvent(new Event("ayumi-theme-changed"));
  }, [light]);
  useEffect(() => {
    localStorage.setItem("ayumi-sidebar-collapsed", String(collapsed));
  }, [collapsed]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch((s) => !s);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        setCollapsed((s) => !s);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      document
        .querySelectorAll<HTMLDetailsElement>("details[open]")
        .forEach((detail) => {
          if (!detail.contains(event.target as Node)) detail.open = false;
        });
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape")
        document
          .querySelectorAll<HTMLDetailsElement>("details[open]")
          .forEach((detail) => {
            detail.open = false;
            detail.querySelector<HTMLElement>("summary")?.focus();
          });
    };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", escape);
    };
  }, []);
  useEffect(() => {
    const appearance = (event: Event) =>
      setLight((event as CustomEvent<boolean>).detail);
    document.documentElement.toggleAttribute(
      "data-reduced-motion",
      localStorage.getItem("ayumi-reduced-motion") === "true",
    );
    window.addEventListener("ayumi-appearance", appearance);
    return () => window.removeEventListener("ayumi-appearance", appearance);
  }, []);
  const navClass = "sidebar-link";
  return (
    <div
      className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}
      style={{ "--sidebar-width": `${width}px` } as CSSProperties}
    >
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <aside className="app-sidebar" aria-label="Workspace navigation">
        <div className="workspace-switcher">
          <details>
            <summary aria-label="Workspace menu">
              <span className="workspace-mark">
                <Layers3 />
              </span>
              <span className="sidebar-label">Ayumi</span>
              <ChevronDown className="sidebar-label size-3" />
            </summary>
            <div className="workspace-menu">
              <p className="menu-label">Workspace</p>
              <WorkspaceControls menu />
              <Link to="/">All projects</Link>
              <Link to="/preferences">Preferences</Link>
              <Link to="/design-system">Interface foundations</Link>
              <p className="menu-label">Projects</p>
              {repositories.isPending ? (
                <p className="menu-label" role="status">
                  Loading projects…
                </p>
              ) : repositories.isError ? (
                <button onClick={() => void repositories.refetch()}>
                  Could not load projects. Retry
                </button>
              ) : repositories.data.length === 0 ? (
                <p className="menu-label">No projects available</p>
              ) : (
                repositories.data.map(
                  (project) =>
                    project.owner?.login &&
                    project.name && (
                      <Link
                        key={project.id}
                        to="/$owner/$repo"
                        params={{
                          owner: project.owner.login,
                          repo: project.name,
                        }}
                        onClick={(event) => {
                          const menu = event.currentTarget.closest("details");
                          if (menu) menu.open = false;
                        }}
                      >
                        <Box className="size-4" />
                        <span className="truncate">{project.name}</span>
                      </Link>
                    ),
                )
              )}
              <button onClick={() => setLight(!light)}>
                {light ? <Moon /> : <Sun />}Use {light ? "dark" : "light"}{" "}
                appearance
              </button>
            </div>
          </details>
          <button
            className="icon-button sidebar-label"
            aria-label="Search workspace"
            title="Search (Ctrl K)"
            onClick={() => setSearch(true)}
          >
            <Search />
          </button>
          {owner && repo && (
            <Link
              to="/$owner/$repo/issues/new"
              params={{ owner, repo }}
              search={{ ref }}
              className="icon-button sidebar-label"
              title="New issue"
              aria-label="New issue"
            >
              <SquarePen />
            </Link>
          )}
        </div>
        <WorkspaceControls />
        <div className="sidebar-scroll">
          <nav aria-label="Workspace">
            <Link
              to="/"
              activeOptions={{ exact: true }}
              className={navClass}
              aria-label="Projects"
            >
              <FolderKanban />
              <span className="sidebar-label">Projects</span>
            </Link>
            <button
              className={navClass}
              onClick={() => setSearch(true)}
              title="Search workspace"
            >
              <Search />
              <span className="sidebar-label">Search</span>
              <kbd className="sidebar-label ml-auto">Ctrl K</kbd>
            </button>
          </nav>
          <nav aria-label="Delivery pipeline" className="mt-3">
            <Link to="/tasks" aria-label="Tasks" className={navClass}>
              <CircleDot />
              <span className="sidebar-label">Tasks</span>
            </Link>
            <Link
              to="/automations"
              aria-label="Automations"
              className={navClass}
            >
              <Bot />
              <span className="sidebar-label">Automations</span>
            </Link>
            <Link to="/workflows" aria-label="Workflows" className={navClass}>
              <Layers3 />
              <span className="sidebar-label">Workflows</span>
            </Link>
            <Link
              to="/team-settings"
              aria-label="Team settings"
              className={navClass}
            >
              <Settings2 />
              <span className="sidebar-label">Team settings</span>
            </Link>
            <Link
              to="/workload"
              aria-label="Team workload"
              className={navClass}
            >
              <Bot />
              <span className="sidebar-label">Team workload</span>
            </Link>
            <Link to="/attention" aria-label="Attention" className={navClass}>
              <CheckCheck />
              <span className="sidebar-label">Attention</span>
            </Link>
            <Link
              to="/pipeline"
              search={{ tab: "approvals" }}
              className={navClass}
              aria-label="Needs review"
            >
              <CheckCheck />
              <span className="sidebar-label">Needs review</span>
            </Link>
            <Link
              to="/pipeline"
              search={{ tab: "runs" }}
              className={navClass}
              aria-label="Agent runs"
            >
              <Bot />
              <span className="sidebar-label">Agent runs</span>
            </Link>
            <Link
              to="/pipeline"
              search={{ tab: "deployments" }}
              className={navClass}
              aria-label="Deployments"
            >
              <Server />
              <span className="sidebar-label">Deployments</span>
            </Link>
          </nav>
          {owner && repo && (
            <div className="sidebar-section">
              <button
                aria-label="Toggle project navigation"
                className="sidebar-section-title"
                onClick={() => setProjectsOpen(!projectsOpen)}
                aria-expanded={projectsOpen}
              >
                <span className="sidebar-label">Project</span>
                <ChevronDown
                  className={`size-3 ${projectsOpen ? "" : "-rotate-90"}`}
                />
              </button>
              {projectsOpen && (
                <nav aria-label="Project">
                  <Link
                    to="/$owner/$repo/plan"
                    params={{ owner, repo }}
                    search={{ ref }}
                    aria-label={`Project ${repo}`}
                    className="sidebar-link project-identity"
                  >
                    <Box />
                    <span className="sidebar-label truncate">{repo}</span>
                  </Link>
                  <div className="sidebar-subnav">
                    <Link
                      to="/$owner/$repo/plan"
                      params={{ owner, repo }}
                      search={{ ref }}
                      className={navClass}
                      aria-label="Overview"
                    >
                      <Columns3 />
                      <span className="sidebar-label">Overview</span>
                    </Link>
                    <Link
                      to="/$owner/$repo/issues"
                      params={{ owner, repo }}
                      search={{ ref }}
                      className={navClass}
                      aria-label="Issues"
                    >
                      <CircleDot />
                      <span className="sidebar-label">Issues</span>
                    </Link>
                    <Link
                      to="/$owner/$repo/pulls"
                      params={{ owner, repo }}
                      search={{ ref }}
                      className={navClass}
                      aria-label="Pull requests"
                    >
                      <GitPullRequest />
                      <span className="sidebar-label">Pull requests</span>
                    </Link>
                    <Link
                      to="/$owner/$repo"
                      params={{ owner, repo }}
                      search={{ ref }}
                      activeOptions={{ exact: true }}
                      className={navClass}
                      aria-label="Repository"
                    >
                      <Code2 />
                      <span className="sidebar-label">Repository</span>
                    </Link>
                    <Link
                      to="/$owner/$repo/commits"
                      params={{ owner, repo }}
                      search={{ ref }}
                      className={navClass}
                      aria-label="Commits"
                    >
                      <GitCommitHorizontal />
                      <span className="sidebar-label">Commits</span>
                    </Link>
                  </div>
                </nav>
              )}
            </div>
          )}
        </div>
        <div className="sidebar-bottom">
          <CurrentUser />
          <Link
            to="/preferences"
            className="icon-button"
            aria-label="Preferences"
            title="Preferences"
          >
            <Settings2 />
          </Link>
          <div className="flex items-center">
            <button
              className="icon-button"
              aria-label={`Use ${light ? "dark" : "light"} theme`}
              title="Toggle appearance"
              onClick={() => setLight(!light)}
            >
              {light ? <Moon /> : <Sun />}
            </button>
            <button
              className="icon-button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title="Toggle sidebar (Ctrl \\)"
              onClick={() => setCollapsed(!collapsed)}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
          </div>
        </div>
        {!collapsed && (
          <div
            className="sidebar-resizer"
            role="separator"
            aria-label="Sidebar width"
            aria-orientation="vertical"
            aria-valuenow={width}
            aria-valuemin={200}
            aria-valuemax={330}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                const w = Math.max(
                  200,
                  Math.min(330, width + (e.key === "ArrowRight" ? 8 : -8)),
                );
                setWidth(w);
                localStorage.setItem("ayumi-sidebar-width", String(w));
              }
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                const w = Math.max(200, Math.min(330, e.clientX));
                setWidth(w);
                localStorage.setItem("ayumi-sidebar-width", String(w));
              }
            }}
            onPointerUp={(e) =>
              e.currentTarget.releasePointerCapture(e.pointerId)
            }
          />
        )}
      </aside>
      <div className="app-content">{children}</div>
      <ToastRegion />
      {search && <CommandPalette onClose={() => setSearch(false)} />}
    </div>
  );
}
