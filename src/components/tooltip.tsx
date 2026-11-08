import type { ReactNode } from "react";
import { useId } from "react";
export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <span className="tooltip-trigger" aria-describedby={id}>
      {children}
      <span id={id} className="app-tooltip" role="tooltip">
        {label}
      </span>
    </span>
  );
}
