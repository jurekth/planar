import type { ReactNode, Ref } from "react";
import { stateClassName } from "../lib/utils";
import { Combobox } from "@base-ui/react/combobox";
import { CheckIcon, ChevronDownIcon, SearchIcon } from "./icons";
export function MultiSelect({
  options,
  ref,
  className,
  id,
  name,
  required,
  value,
  onValueChange,
  disabled,
  placeholder = "Select…",
  variant = "default",
  icon,
  "aria-label": ariaLabel,
}: {
  ref?: Ref<HTMLButtonElement>;
  className?: Combobox.Trigger.Props["className"];
  id?: string;
  name?: string;
  required?: boolean;
  options: readonly { value: string; label: string }[];
  value: readonly string[];
  onValueChange: (value: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  variant?: "default" | "pill";
  icon?: ReactNode;
  "aria-label"?: string;
}) {
  const items = options.map((o) => o.value);
  const label = (id: string) =>
    options.find((o) => o.value === id)?.label ?? "Unavailable item";
  return (
    <Combobox.Root
      name={name}
      required={required}
      items={items}
      multiple
      value={[...value]}
      onValueChange={onValueChange}
      itemToStringLabel={label}
      disabled={disabled}
    >
      <Combobox.Trigger
        ref={ref}
        id={id}
        className={stateClassName("ui-select-trigger", className)}
        aria-label={ariaLabel}
        data-variant={variant}
        data-has-value={value.length ? "" : undefined}
      >
        {icon}
        <span className="truncate">
          {value.length
            ? `${label(value[0]!)}${value.length > 1 ? ` +${value.length - 1}` : ""}`
            : placeholder}
        </span>
        <ChevronDownIcon size={14} data-slot="select-chevron" />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner
          sideOffset={4}
          align="start"
          className="ui-positioner"
        >
          <Combobox.Popup
            className="ui-popup ui-multi-select"
            aria-label={ariaLabel}
          >
            <div className="ui-picker-input">
              <SearchIcon size={14} />
              <Combobox.Input
                placeholder="Search…"
                aria-label={`Search ${ariaLabel ?? "choices"}`}
              />
            </div>
            <Combobox.Empty className="menu-message">No matches</Combobox.Empty>
            <Combobox.List className="ui-choice-list">
              {(item: string) => (
                <Combobox.Item
                  key={item}
                  value={item}
                  className="ui-select-option"
                >
                  <span className="ui-choice-check">
                    <Combobox.ItemIndicator>
                      <CheckIcon size={14} />
                    </Combobox.ItemIndicator>
                  </span>
                  {label(item)}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
