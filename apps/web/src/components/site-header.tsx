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
  Settings2,
  CheckCheck,
  CircleDot,
  Layers3,
  Bot,
  Zap,
  GitBranch,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  Moon,
  ChevronDown,
  Check,
  ArrowLeft,
  Code2,
  Activity,
} from "lucide-react";
import { useProductWorkspace } from "@/features/workspace";
import { SignOutButton } from "@/features/auth";
import { ToastRegion } from "./toast";
import { CommandPalette } from "./command-palette";

const workspaceLinks = [
  { to: "/issues", label: "Issues", icon: CircleDot },
  { to: "/projects", label: "Projects", icon: Layers3 },
  { to: "/agents", label: "Agents", icon: Bot },
  { to: "/repositories", label: "Repositories", icon: Code2 },
  { to: "/activity", label: "Activity", icon: Activity },
] as const;
function SettingsNavigation() {
  return (
    <nav aria-label="Settings">
      <p className="sidebar-section-label">Personal</p>
      <Link className="sidebar-link" to="/preferences">
        Preferences
      </Link>
      <p className="sidebar-section-label">Workspace</p>
      <Link
        className="sidebar-link"
        to="/settings"
        activeOptions={{ exact: true }}
      >
        Members and roles
      </Link>
      {[
        { section: "tags", label: "Tags" },
        { section: "policies", label: "Checkpoint policies" },
        { section: "notifications", label: "Notifications" },
        { section: "tag-flow", label: "Tag flow" },
        { section: "defaults", label: "Defaults" },
      ].map((item) => (
        <Link
          key={item.section}
          className="sidebar-link"
          to="/settings/$section"
          params={{ section: item.section }}
        >
          {item.label}
        </Link>
      ))}
      <p className="sidebar-section-label">Resources</p>
      <Link className="sidebar-link" to="/triggers">
        Triggers
      </Link>
      <Link className="sidebar-link" to="/workflows">
        Workflows
      </Link>
      <Link className="sidebar-link" to="/agents">
        Agents
      </Link>
      <Link className="sidebar-link" to="/repositories">
        Repositories
      </Link>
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
            <ArrowLeft size={16} />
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
                  <Layers3 size={13} />
                </span>
                <span className="sidebar-label truncate">
                  {workspace.organisation.name}
                </span>
                <ChevronDown className="sidebar-label" size={12} />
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
                            workspace.organisation.id && <Check size={14} />}
                        </span>
                        {item.organisation.name}
                      </Menu.Item>
                    ))}
                    <Menu.Separator />
                    <Menu.LinkItem render={<Link to="/settings" />}>
                      <Settings2 />
                      Settings
                    </Menu.LinkItem>
                    <Menu.LinkItem render={<Link to="/preferences" />}>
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
                <Search />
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
                  <CheckCheck />
                  <span className="sidebar-label">Attention</span>
                </Link>
              </Tooltip>
              <Tooltip label="My issues">
                <Link
                  to="/my-issues"
                  className="sidebar-link"
                  aria-label="My issues"
                >
                  <CircleDot />
                  <span className="sidebar-label">My issues</span>
                </Link>
              </Tooltip>
              <Collapsible.Root defaultOpen className="sidebar-group">
                <Collapsible.Trigger
                  className="sidebar-section-label"
                  aria-label="Workspace navigation group"
                >
                  <span className="sidebar-label">Workspace</span>
                  <ChevronDown className="sidebar-group-chevron" size={12} />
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
                  <ChevronDown className="sidebar-group-chevron" size={12} />
                </Collapsible.Trigger>
                <Collapsible.Panel className="sidebar-group-panel">
                  <Tooltip label="Triggers">
                    <Link
                      to="/triggers"
                      className="sidebar-link"
                      aria-label="Triggers"
                    >
                      <Zap />
                      <span className="sidebar-label">Triggers</span>
                    </Link>
                  </Tooltip>
                  <Tooltip label="Workflows">
                    <Link
                      to="/workflows"
                      className="sidebar-link"
                      aria-label="Workflows"
                    >
                      <GitBranch />
                      <span className="sidebar-label">Workflows</span>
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
              <Settings2 />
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
                {light ? <Moon /> : <Sun />}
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
                  {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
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
              <ArrowLeft size={16} />
              Workspace
            </Link>
            <Button variant="outline" onClick={() => setSettingsMenu(true)}>
              Settings
              <ChevronDown size={14} />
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
