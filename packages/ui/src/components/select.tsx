import type { ReactNode, Ref } from "react";
import { Select as Primitive } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "../lib/utils";

/** A single-choice control with one shared keyboard, popup and form contract. */
export function Select({
  options,
  className,
  id,
  "aria-label": ariaLabel,
  onValueChange,
  variant = "default",
  title,
  ref,
  ...props
}: {
  ref?: Ref<HTMLButtonElement>;
  options: readonly { value: string; label: string; icon?: ReactNode }[];
  id?: string;
  name?: string;
  "aria-label"?: string;
  className?: string;
  variant?: "default" | "ghost";
  title?: string;
  value?: string;
  defaultValue?: string;
  disabled?: boolean;
  required?: boolean;
  onValueChange?: (value: string) => void;
}) {
  return (
    <Primitive.Root
      {...props}
      items={options}
      onValueChange={(value) => {
        if (value !== null) onValueChange?.(value);
      }}
    >
      <Primitive.Trigger
        ref={ref}
        data-slot="select-trigger"
        data-variant={variant}
        title={title}
        id={id}
        aria-label={ariaLabel}
        className={cn(
          "ui-select-trigger",
          variant === "ghost" && "ui-select-ghost",
          className,
        )}
      >
        <Primitive.Value className="truncate">
          {(value) => {
            const option = options.find((o) => o.value === value);
            return (
              <span className="ui-select-value">
                {option?.icon}
                <span className="truncate">
                  {option?.label ?? (value ? "Unavailable item" : "Select…")}
                </span>
              </span>
            );
          }}
        </Primitive.Value>
        <Primitive.Icon>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Primitive.Icon>
      </Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Positioner sideOffset={4} className="ui-select-positioner">
          <Primitive.Popup className="ui-select-popup">
            <Primitive.List>
              {options.map((option) => (
                <Primitive.Item
                  key={option.value}
                  value={option.value}
                  className="ui-select-option"
                >
                  <span className="flex size-4 items-center justify-center">
                    <Primitive.ItemIndicator>
                      <Check className="size-3.5" />
                    </Primitive.ItemIndicator>
                  </span>
                  {option.icon}
                  <Primitive.ItemText>{option.label}</Primitive.ItemText>
                </Primitive.Item>
              ))}
            </Primitive.List>
          </Primitive.Popup>
        </Primitive.Positioner>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
