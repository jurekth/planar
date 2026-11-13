import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/utils";
export function Kbd(props: ComponentProps<"kbd">) {
  return <kbd {...props} />;
}
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      {icon && <div className="empty-state-icon">{icon}</div>}
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}
export function ListRow({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cn("data-row", className)} />;
}
export function TableRow({ className, ...props }: ComponentProps<"tr">) {
  return <tr {...props} className={cn("ui-table-row", className)} />;
}
