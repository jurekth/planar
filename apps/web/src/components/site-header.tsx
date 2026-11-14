import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Menu, Collapsible } from "@newfront/ui/components/primitives";
import { Dialog } from "@newfront/ui/components/dialog";
import { Button, IconButton } from "@newfront/ui/components/button";
import { ScrollArea } from "@newfront/ui/components/scroll-area";
import { Tooltip } from "@newfront/ui/components/tooltip";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@newfront/ui/components/avatar";
import {
  ActivityIcon,
  AgentsIcon,
  ArrowLeftIcon,
  CheckIcon,
  ChevronDownIcon,
  DisplayIcon,
  HistoryIcon,
  InboxIcon,
  LabelIcon,
  IssuesIcon,
  MoonIcon,
  PipelineIcon,
  ProjectsIcon,
  RepositoriesIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SidebarIcon,
  SplitIcon,
  SunIcon,
  TriggerIcon,
  UserIcon,
  WorkflowIcon,
} from "@newfront/ui/components/icons";
import { useProductWorkspace } from "@/features/workspace";
import { SignOutButton } from "@/features/auth";
import { ToastRegion } from "./toast";
import { CommandPalette } from "./command-palette";

const workspaceLinks = [
  { to: "/issues", label: "Issues", icon: IssuesIcon },
  { to: "/projects", label: "Projects", icon: ProjectsIcon },
  { to: "/agents", label: "Agents", icon: AgentsIcon },
  { to: "/repositories", label: "Repositories", icon: RepositoriesIcon },
  { to: "/activity", label: "Activity", icon: ActivityIcon },
] as const;
const settingsGroups = [
  {
    label: "Personal",
    links: [{ to: "/preferences", label: "Preferences", icon: DisplayIcon }],
  },
  {
    label: "Workspace",
    links: [
      {
        to: "/settings",
        label: "Members and roles",
        icon: UserIcon,
        exact: true,
      },
      { section: "tags", label: "Tags", icon: LabelIcon },
      {
        section: "policies",
        label: "Checkpoint policies",
        icon: ShieldCheckIcon,
      },
      { section: "notifications", label: "Notifications", icon: InboxIcon },
      { section: "tag-flow", label: "Tag flow", icon: SplitIcon },
      { section: "defaults", label: "Defaults", icon: HistoryIcon },
    ],
  },
  {
    label: "Resources",
    links: [
      { to: "/triggers", label: "Triggers", icon: TriggerIcon },
      { to: "/workflows", label: "Workflows", icon: WorkflowIcon },
      { to: "/agents", label: "Agents", icon: AgentsIcon },
      { to: "/repositories", label: "Repositories", icon: RepositoriesIcon },
    ],
  },
] as const;
function SettingsNavigation() {
  return (
    <nav aria-label="Settings">
      {settingsGroups.map((group) => (
        <div key={group.label}>
          <p className="sidebar-section-label">{group.label}</p>
          {group.links.map((item) =>
            "section" in item ? (
              <Link
                key={item.section}
                className="sidebar-link"
                to="/settings/$section"
                params={{ section: item.section }}
              >
                <item.icon />
                {item.label}
              </Link>
            ) : (
              <Link
                key={item.to}
                className="sidebar-link"
                to={item.to}
                activeOptions={{ exact: "exact" in item }}
              >
                <item.icon />
                {item.label}
              </Link>
            ),
          )}
        </div>
      ))}
    </nav>
  );
}
export function SiteHeader({ children }: { children: ReactNode }) {
  const { identity, memberships, workspace, selectWorkspace } =
    useProductWorkspace();
  const pathname = useLocation({ select: (l) => l.pathname }),
    settings = pathname.startsWith("/settings") || pathname === "/preferences";
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("ayumi-sidebar-collapsed") === "true",
  );
  const [width, setWidth] = useState(() =>
    Math.max(
      200,
      Math.min(330, Number(localStorage.getItem("ayumi-sidebar-width")) || 244),
    ),
  );
  const [settingsMenu, setSettingsMenu] = useState(false);
  useEffect(() => setSettingsMenu(false), [pathname]);
  const [search, setSearch] = useState(false),
    [light, setLight] = useState(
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
        setSearch((v) => !v);
      }
      if ((event.metaKey || event.ctrlKey) && event.key === "\\") {
        event.preventDefault();
        setCollapsed((v) => !v);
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
  function navItem(item: (typeof workspaceLinks)[number]) {
    return (
      <Tooltip key={item.to} label={item.label}>
        <Link to={item.to} className="sidebar-link" aria-label={item.label}>
          <item.icon />
          <span className="sidebar-label">{item.label}</span>
        </Link>
      </Tooltip>
    );
  }
  return (
    <div
      className={`app-shell ${collapsed && !settings ? "sidebar-collapsed" : ""} ${settings ? "settings-shell" : ""}`}
      style={{ "--sidebar-width": `${width}px` } as CSSProperties}
    >
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <aside
        className="app-sidebar"
        aria-label={settings ? "Settings navigation" : "Workspace navigation"}
      >
        {settings ? (
          <Link to="/my-issues" className="settings-back">
            <ArrowLeftIcon size={16} />
            Back to workspace
          </Link>
        ) : (
          <div className="workspace-switcher">
            <Menu.Root>
              <Menu.Trigger
                className="workspace-trigger"
                aria-label="Workspace menu"
              >
                <span className="workspace-mark">
                  <ProjectsIcon size={13} />
                </span>
                <span className="sidebar-label truncate">
                  {workspace.organisation.name}
                </span>
                <ChevronDownIcon className="sidebar-label" size={12} />
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner sideOffset={4} align="start">
                  <Menu.Popup className="workspace-menu">
                    <p className="menu-label">Workspaces</p>
                    {memberships.map((item) => (
                      <Menu.Item
                        key={item.organisation.id}
                        onClick={() => selectWorkspace(item.organisation.id)}
                      >
                        <span className="ui-choice-check">
                          {item.organisation.id ===
                            workspace.organisation.id && (
                            <CheckIcon size={14} />
                          )}
                        </span>
                        {item.organisation.name}
                      </Menu.Item>
                    ))}
                    <Menu.Separator />
                    <Menu.LinkItem render={<Link to="/settings" />}>
                      <SettingsIcon />
                      Settings
                    </Menu.LinkItem>
                    <Menu.LinkItem render={<Link to="/preferences" />}>
                      <DisplayIcon />
                      Preferences
                    </Menu.LinkItem>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
            <Tooltip label="Search (Ctrl K)">
              <IconButton
                label="Search workspace"
                onClick={() => setSearch(true)}
              >
                <SearchIcon />
              </IconButton>
            </Tooltip>
          </div>
        )}
        <ScrollArea className="sidebar-scroll">
          {settings ? (
            <SettingsNavigation />
          ) : (
            <nav aria-label="Workspace">
              <Tooltip label="Attention">
                <Link
                  to="/attention"
                  className="sidebar-link"
                  aria-label="Attention"
                >
                  <InboxIcon />
                  <span className="sidebar-label">Attention</span>
                </Link>
              </Tooltip>
              <Tooltip label="My issues">
                <Link
                  to="/my-issues"
                  className="sidebar-link"
                  aria-label="My issues"
                >
                  <IssuesIcon />
                  <span className="sidebar-label">My issues</span>
                </Link>
              </Tooltip>
              <Collapsible.Root defaultOpen className="sidebar-group">
                <Collapsible.Trigger
                  className="sidebar-section-label"
                  aria-label="Workspace navigation group"
                >
                  <span className="sidebar-label">Workspace</span>
                  <ChevronDownIcon
                    className="sidebar-group-chevron"
                    size={12}
                  />
                </Collapsible.Trigger>
                <Collapsible.Panel className="sidebar-group-panel">
                  {workspaceLinks.map(navItem)}
                </Collapsible.Panel>
              </Collapsible.Root>
              <Collapsible.Root defaultOpen className="sidebar-group">
                <Collapsible.Trigger
                  className="sidebar-section-label"
                  aria-label="Automation navigation group"
                >
                  <span className="sidebar-label">Automation</span>
                  <ChevronDownIcon
                    className="sidebar-group-chevron"
                    size={12}
                  />
                </Collapsible.Trigger>
                <Collapsible.Panel className="sidebar-group-panel">
                  <Tooltip label="CI/CD">
                    <Link
                      to="/cicd"
                      className="sidebar-link"
                      aria-label="CI/CD"
                    >
                      <PipelineIcon />
                      <span className="sidebar-label">CI/CD</span>
                    </Link>
                  </Tooltip>
                  <Tooltip label="Triggers">
                    <Link
                      to="/triggers"
                      className="sidebar-link"
                      aria-label="Triggers"
                    >
                      <TriggerIcon />
                      <span className="sidebar-label">Triggers</span>
                    </Link>
                  </Tooltip>
                  <Tooltip label="Workflows">
                    <Link
                      to="/workflows"
                      className="sidebar-link"
                      aria-label="Workflows"
                    >
                      <WorkflowIcon />
                      <span className="sidebar-label">Workflows</span>
                    </Link>
                  </Tooltip>
                  <Tooltip label="Runs">
                    <Link to="/runs" className="sidebar-link" aria-label="Runs">
                      <HistoryIcon />
                      <span className="sidebar-label">Runs</span>
                    </Link>
                  </Tooltip>
                </Collapsible.Panel>
              </Collapsible.Root>
            </nav>
          )}
        </ScrollArea>
        {!settings && (
          <Tooltip label="Workspace settings">
            <Link
              to="/settings"
              className="sidebar-link sidebar-settings"
              aria-label="Workspace settings"
            >
              <SettingsIcon />
              <span className="sidebar-label">Settings</span>
            </Link>
          </Tooltip>
        )}
        <div className="sidebar-bottom">
          <Menu.Root>
            <Menu.Trigger
              className="account-trigger"
              aria-label={`Account: ${identity.name}`}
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
              <Menu.Positioner side="top" align="start" sideOffset={8}>
                <Menu.Popup>
                  <p className="menu-label">{identity.email}</p>
                  <Menu.LinkItem render={<Link to="/preferences" />}>
                    <DisplayIcon />
                    Preferences
                  </Menu.LinkItem>
                  <SignOutButton menu />
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          <div className="sidebar-bottom-actions">
            <Tooltip label={`Use ${light ? "dark" : "light"} theme`}>
              <IconButton
                label={`Use ${light ? "dark" : "light"} theme`}
                onClick={() => setLight(!light)}
              >
                {light ? <MoonIcon /> : <SunIcon />}
              </IconButton>
            </Tooltip>
            {!settings && (
              <Tooltip
                label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                <IconButton
                  label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  onClick={() => setCollapsed(!collapsed)}
                >
                  {collapsed ? <SidebarIcon /> : <SidebarIcon />}
                </IconButton>
              </Tooltip>
            )}
          </div>
        </div>
        {!collapsed && !settings && (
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
            onPointerDown={(e) =>
              e.currentTarget.setPointerCapture(e.pointerId)
            }
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                resize(e.clientX);
            }}
            onPointerUp={(e) =>
              e.currentTarget.releasePointerCapture(e.pointerId)
            }
          />
        )}
      </aside>
      <div className="app-content">
        {settings && (
          <div className="mobile-settings-nav">
            <Link to="/my-issues">
              <ArrowLeftIcon size={16} />
              Workspace
            </Link>
            <Button variant="secondary" onClick={() => setSettingsMenu(true)}>
              Settings
              <ChevronDownIcon size={14} />
            </Button>
          </div>
        )}
        {children}
      </div>
      <ToastRegion />
      {settingsMenu && (
        <Dialog title="Settings" onClose={() => setSettingsMenu(false)}>
          <div className="mobile-settings-links">
            <SettingsNavigation />
          </div>
        </Dialog>
      )}
      {search && <CommandPalette onClose={() => setSearch(false)} />}
    </div>
  );
}
