import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Popover } from "@newfront/ui/components/primitives";
import type { ReactNode } from "react";
import {
  ChevronRightIcon,
  CloseIcon,
  DisplayIcon,
  EllipsisIcon,
  SearchIcon,
} from "@newfront/ui/components/icons";
/** Page header: muted `breadcrumb` links, the title, a muted `subtitle` or count, then `actions`. */
export function ViewHeader({
  title,
  breadcrumb,
  subtitle,
  actions,
}: {
  title: string;
  breadcrumb?: ReactNode;
  subtitle?: string | number;
  actions?: ReactNode;
}) {
  return (
    <header className="view-header">
      {breadcrumb && (
        <div className="view-breadcrumb">
          {breadcrumb}
          <ChevronRightIcon size={12} aria-hidden="true" />
        </div>
      )}
      <h1>{title}</h1>
      {subtitle !== undefined && subtitle !== "" && (
        <span className="view-header-subtitle">{subtitle}</span>
      )}
      <div className="ml-auto flex items-center gap-2">{actions}</div>
    </header>
  );
}
export function ListToolbar({
  children,
  search,
  onSearch,
  searchLabel = "Filter items",
  trailing,
}: {
  children?: ReactNode;
  search?: string;
  onSearch?: (s: string) => void;
  searchLabel?: string;
  trailing?: ReactNode;
}) {
  return (
    <div className="list-toolbar">
      <div className="toolbar-filters">{children}</div>
      <div className="toolbar-trailing">
        {onSearch && (
          <label className="list-search">
            <SearchIcon />
            <Input
              aria-label={searchLabel}
              placeholder="Filter…"
              value={search}
              onChange={(e) => onSearch(e.target.value)}
            />
            {search && (
              <Button
                variant="plain"
                className="search-clear"
                aria-label="Clear filter"
                onClick={() => onSearch("")}
              >
                <CloseIcon size={12} />
              </Button>
            )}
          </label>
        )}
        {trailing}
      </div>
    </div>
  );
}
export function DisplayOptions({ children }: { children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        className="icon-button"
        aria-label="Display options"
        title="Display options"
      >
        <DisplayIcon />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          className="menu-positioner"
          sideOffset={6}
          align="end"
        >
          <Popover.Popup aria-label="Display options" className="display-menu">
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
export function GroupHeading({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children?: ReactNode;
}) {
  return (
    <div className="group-heading">
      {children}
      <span>{title}</span>
      {count !== undefined && (
        <span className="text-muted-foreground">{count}</span>
      )}
    </div>
  );
}

export function ToolbarPopover({
  label,
  children,
  icon = false,
}: {
  label: string;
  children: ReactNode;
  icon?: boolean;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger
        className={icon ? "icon-button" : "tab-pill"}
        aria-label={label}
        title={label}
      >
        {icon ? <EllipsisIcon /> : label}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          className="menu-positioner"
          sideOffset={6}
          align="end"
        >
          <Popover.Popup aria-label={label} className="toolbar-popup">
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
