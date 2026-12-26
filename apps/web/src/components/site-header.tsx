import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Menu } from "@newfront/ui/components/primitives";
import { IconButton } from "@newfront/ui/components/button";
import { ScrollArea } from "@newfront/ui/components/scroll-area";
import { Tooltip } from "@newfront/ui/components/tooltip";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@newfront/ui/components/avatar";
import {
  ConnectionsIcon,
  PreferencesIcon,
  MoonIcon,
  SearchIcon,
  SidebarIcon,
  SunIcon,
} from "@newfront/ui/components/icons";
import { themeColorScheme } from "@newfront/domain";
import { destinations } from "@newfront/data/destinations";
import { useProfile, useSaveTheme } from "@newfront/data/profile";
import { SignOutButton } from "@/features/auth";
import { chooseTheme, useTheme } from "@/lib/theme";
import { NotificationBell } from "@/features/notifications/notification-bell";
import { TimerControl } from "@/features/timer/timer-control";
import { PlanarMark } from "./planar-mark";
import { ToastRegion } from "./toast";
import { CommandPalette } from "./command-palette";
export function SiteHeader({
  children,
  identity,
}: {
  children: ReactNode;
  identity: { name: string; email: string; image?: string | null };
}) {
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("planar-sidebar-collapsed") === "true",
  );
  const [width, setWidth] = useState(() =>
    Math.max(
      200,
      Math.min(
        330,
        Number(localStorage.getItem("planar-sidebar-width")) || 244,
      ),
    ),
  );
  const [search, setSearch] = useState(false);
  const theme = useTheme();
  const profile = useProfile();
  const saveTheme = useSaveTheme();
  const other = themeColorScheme(theme) === "dark" ? "light" : "dark";
  const accountTheme = profile.data?.theme;
  useEffect(() => {
    if (accountTheme) chooseTheme(accountTheme);
  }, [accountTheme]);
  useEffect(() => {
    localStorage.setItem("planar-sidebar-collapsed", String(collapsed));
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
    document.documentElement.toggleAttribute(
      "data-reduced-motion",
      localStorage.getItem("planar-reduced-motion") === "true",
    );
  }, []);
  function resize(value: number) {
    const next = Math.max(200, Math.min(330, value));
    setWidth(next);
    localStorage.setItem("planar-sidebar-width", String(next));
  }
  const sidebarDestinations = destinations.filter(
    ({ to }) => to !== "/connections" && to !== "/preferences",
  );
  function navItem(item: (typeof destinations)[number]) {
    const grouped = item.to === "/health" || item.to === "/goals";
    return (
      <Tooltip key={item.to} label={item.label}>
        <Link
          to={item.to}
          className="sidebar-link"
          data-break={grouped || undefined}
          aria-label={item.label}
        >
          <item.icon />
          <span className="sidebar-label">{item.label}</span>
        </Link>
      </Tooltip>
    );
  }
  return (
    <div
      className={`app-shell ${collapsed ? "sidebar-collapsed" : ""} `}
      style={{ "--sidebar-width": `${width}px` } as CSSProperties}
    >
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <aside className="app-sidebar" aria-label="Workspace navigation">
        <div className="workspace-switcher">
          <div className="workspace-trigger">
            <PlanarMark />
            <span className="sidebar-label">Planar</span>
          </div>
          <Tooltip label="Search (Ctrl K)">
            <IconButton
              label="Search workspace"
              onClick={() => setSearch(true)}
            >
              <SearchIcon />
            </IconButton>
          </Tooltip>
          <NotificationBell />
        </div>
        <ScrollArea className="sidebar-scroll">
          <nav aria-label="Workspace">{sidebarDestinations.map(navItem)}</nav>
        </ScrollArea>
        <TimerControl />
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
                  <Menu.LinkItem render={<Link to="/connections" />}>
                    <ConnectionsIcon />
                    Connections
                  </Menu.LinkItem>
                  <Menu.LinkItem render={<Link to="/preferences" />}>
                    <PreferencesIcon />
                    Preferences
                  </Menu.LinkItem>
                  <SignOutButton menu />
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          <div className="sidebar-bottom-actions">
            <Tooltip label={`Use ${other} theme`}>
              <IconButton
                label={`Use ${other} theme`}
                onClick={() => {
                  chooseTheme(other);
                  saveTheme.save(other);
                }}
              >
                {other === "dark" ? <MoonIcon /> : <SunIcon />}
              </IconButton>
            </Tooltip>
            <Tooltip label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
              <IconButton
                label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                onClick={() => setCollapsed(!collapsed)}
              >
                <SidebarIcon />
              </IconButton>
            </Tooltip>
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
      <div className="app-content">{children}</div>
      <ToastRegion />
      {search && <CommandPalette onClose={() => setSearch(false)} />}
    </div>
  );
}
