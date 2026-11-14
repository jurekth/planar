import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/utils";
export function Kbd(props: ComponentProps<"kbd">) {
  return <kbd {...props} />;
}
/**
 * Centred placeholder for an empty, missing or failed region. Render it as a direct
 * child of the page section so it centres in the space below the header and toolbar.
 * Keep `description` to one sentence that adds to the title rather than repeating it.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  role,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  role?: "alert" | "status";
}) {
  return (
    <div role={role} className="empty-state">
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
