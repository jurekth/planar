import type { ReactNode } from "react";
import { ChevronRightIcon } from "@newfront/ui/components/icons";
export function ViewHeader({
  title,
  breadcrumb,
  subtitle,
}: {
  title: string;
  breadcrumb?: ReactNode;
  subtitle?: string | number;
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
    </header>
  );
}
