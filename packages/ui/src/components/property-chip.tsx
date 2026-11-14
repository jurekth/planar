import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/utils";

/**
 * Compact pill for a property in a creation dialog. Use as a Popover/Menu trigger
 * (`<Popover.Trigger render={<PropertyChip icon={...}>Labels</PropertyChip>} />`)
 * or for a plain toggle. Use `Select variant="pill"` for single-choice properties.
 */
export function PropertyChip({
  icon,
  children,
  className,
  ...props
}: ComponentProps<"button"> & { icon?: ReactNode }) {
  return (
    <button type="button" {...props} className={cn("ui-pill", className)}>
      {icon}
      {children}
    </button>
  );
}
