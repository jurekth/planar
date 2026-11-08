import type { ReactNode } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
export function ViewHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="view-header">
      <h1>{title}</h1>
      {subtitle && <span className="view-header-subtitle">{subtitle}</span>}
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
      <div className="flex items-center gap-1">{children}</div>
      <div className="ml-auto flex items-center gap-2">
        {onSearch && (
          <label className="list-search">
            <Search />
            <input
              aria-label={searchLabel}
              placeholder="Filter…"
              value={search}
              onChange={(e) => onSearch(e.target.value)}
            />
          </label>
        )}
        {trailing}
      </div>
    </div>
  );
}
export function DisplayOptions({ children }: { children: ReactNode }) {
  return (
    <details className="display-options">
      <summary
        className="icon-button"
        aria-label="Display options"
        title="Display options"
      >
        <SlidersHorizontal />
      </summary>
      <div className="display-menu">{children}</div>
    </details>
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
      <span>{title}</span>
      {count !== undefined && (
        <span className="text-muted-foreground">{count}</span>
      )}
      {children}
    </div>
  );
}
