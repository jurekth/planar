import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Menu } from "@base-ui/react/menu";
import {
  Settings2,
  Bot,
  CheckCheck,
  CircleDot,
  Code2,
  Layers3,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  Moon,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@newfront/ui/components/avatar";
import { useProductWorkspace } from "@/features/workspace";
import { SignOutButton } from "@/features/auth";
import { ToastRegion } from "./toast";
import { CommandPalette } from "./command-palette";

export function SiteHeader({ children }: { children: ReactNode }) {
  const {
    identity,
    memberships,
    workspace,
    selectWorkspace,
    teamId,
    selectTeam,
  } = useProductWorkspace();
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
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearch((value) => !value);
      }
      if ((event.metaKey || event.ctrlKey) && event.key === "\\") {
        event.preventDefault();
        setCollapsed((value) => !value);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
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
  function resize(value: number) {
    const next = Math.max(200, Math.min(330, value));
    setWidth(next);
    localStorage.setItem("ayumi-sidebar-width", String(next));
  }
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
          <span className="workspace-mark">
            <Layers3 />
          </span>
          <span
            className="sidebar-label truncate"
            title={workspace.organisation.name}
          >
            {workspace.organisation.name}
          </span>
          <button
            className="icon-button ml-auto"
            aria-label="Search workspace"
            title="Search (Ctrl K)"
            onClick={() => setSearch(true)}
          >
            <Search />
          </button>
        </div>
        <div className="team-controls sidebar-label">
          {memberships.length > 1 && (
            <label>
              <span className="sr-only">Organisation</span>
              <select
                aria-label="Organisation"
                value={workspace.organisation.id}
                onChange={(event) => selectWorkspace(event.target.value)}
              >
                {memberships.map((item) => (
                  <option
                    key={item.organisation.id}
                    value={item.organisation.id}
                  >
                    {item.organisation.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            <span className="sr-only">Selected team</span>
            <select
              aria-label="Selected team"
              value={teamId}
              onChange={(event) => selectTeam(event.target.value)}
            >
              <option value="all">All my teams</option>
              {workspace.teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="sidebar-scroll">
          <nav aria-label="Workspace">
            <Link
              to="/attention"
              className="sidebar-link"
              aria-label="Attention"
            >
              <CheckCheck />
              <span className="sidebar-label">Attention</span>
            </Link>
            <Link to="/tasks" className="sidebar-link" aria-label="Tasks">
              <CircleDot />
              <span className="sidebar-label">Tasks</span>
            </Link>
            <Link to="/workload" className="sidebar-link" aria-label="Agents">
              <Bot />
              <span className="sidebar-label">Agents</span>
            </Link>
            <Link
              to="/repositories"
              className="sidebar-link"
              aria-label="Repositories"
            >
              <Code2 />
              <span className="sidebar-label">Repositories</span>
            </Link>
            <Link
              to="/workflows"
              className="sidebar-link"
              aria-label="Workflows"
            >
              <Layers3 />
              <span className="sidebar-label">Workflows</span>
            </Link>
            <Link
              to="/automations"
              className="sidebar-link"
              aria-label="Automations"
            >
              <Bot />
              <span className="sidebar-label">Automations</span>
            </Link>
            <Link
              to="/team-settings"
              className="sidebar-link"
              aria-label="Team settings"
            >
              <Settings2 />
              <span className="sidebar-label">Team settings</span>
            </Link>
            <Link to="/projects" className="sidebar-link" aria-label="Projects">
              <Layers3 />
              <span className="sidebar-label">Projects</span>
            </Link>
          </nav>
        </div>
        <div className="sidebar-bottom">
          <Menu.Root>
            <Menu.Trigger
              className="account-trigger"
              aria-label={`Account: ${identity.name}`}
              title={identity.email}
            >
              <Avatar>
                {identity.image && <AvatarImage src={identity.image} alt="" />}
                <AvatarFallback>
                  {identity.name.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="sidebar-label truncate">{identity.name}</span>
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner
                className="menu-positioner"
                side="top"
                align="start"
                sideOffset={8}
              >
                <Menu.Popup className="context-menu">
                  <p className="menu-label">{identity.email}</p>
                  <Menu.LinkItem
                    render={<Link to="/preferences" />}
                    className="menu-item"
                  >
                    Preferences
                  </Menu.LinkItem>
                  <Menu.LinkItem
                    render={<Link to="/design-system" />}
                    className="menu-item"
                  >
                    Interface foundations
                  </Menu.LinkItem>
                  <SignOutButton menu />
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          <div className="flex items-center">
            <button
              className="icon-button"
              aria-label={`Use ${light ? "dark" : "light"} theme`}
              onClick={() => setLight(!light)}
            >
              {light ? <Moon /> : <Sun />}
            </button>
            <button
              className="icon-button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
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
            onKeyDown={(event) => {
              if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
                event.preventDefault();
                resize(width + (event.key === "ArrowRight" ? 8 : -8));
              }
            }}
            onPointerDown={(event) =>
              event.currentTarget.setPointerCapture(event.pointerId)
            }
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId))
                resize(event.clientX);
            }}
            onPointerUp={(event) =>
              event.currentTarget.releasePointerCapture(event.pointerId)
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
