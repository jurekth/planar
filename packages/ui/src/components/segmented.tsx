import type { CSSProperties, ReactNode } from "react";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { cn } from "../lib/utils";

/** One choice out of a few, always visible. A thumb slides to the chosen segment. */
export function Segmented<Value extends string>({
  options,
  value,
  onValueChange,
  className,
  "aria-label": ariaLabel,
}: {
  options: readonly {
    value: Value;
    label: ReactNode;
    /** Full name, where the label is short or a picture. */
    name?: string;
    disabled?: boolean;
  }[];
  value: Value;
  onValueChange: (value: Value) => void;
  className?: string;
  "aria-label": string;
}) {
  const chosen = options.findIndex((option) => option.value === value);
  return (
    <ToggleGroup
      aria-label={ariaLabel}
      className={cn("ui-segmented", className)}
      style={{ "--count": options.length, "--chosen": chosen } as CSSProperties}
      value={[value]}
      onValueChange={([next]) => {
        // Pressing the chosen segment again would clear the group.
        const option = options.find((o) => o.value === next);
        if (option) onValueChange(option.value);
      }}
    >
      <span className="ui-segmented-thumb" aria-hidden="true" />
      {options.map((option) => (
        <Toggle
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          aria-label={option.name}
          title={option.name}
        >
          {option.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
