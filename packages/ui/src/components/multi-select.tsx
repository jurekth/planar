import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronDown, Search } from "lucide-react";
export function MultiSelect({
  options,
  value,
  onValueChange,
  disabled,
  placeholder = "Select…",
  "aria-label": ariaLabel,
}: {
  options: readonly { value: string; label: string }[];
  value: readonly string[];
  onValueChange: (value: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  "aria-label"?: string;
}) {
  const items = options.map((o) => o.value);
  const label = (id: string) =>
    options.find((o) => o.value === id)?.label ?? "Unavailable item";
  return (
    <Combobox.Root
      items={items}
      multiple
      value={[...value]}
      onValueChange={onValueChange}
      itemToStringLabel={label}
      disabled={disabled}
    >
      <Combobox.Trigger className="ui-select-trigger" aria-label={ariaLabel}>
        <span className="truncate">
          {value.length
            ? `${label(value[0]!)}${value.length > 1 ? ` +${value.length - 1}` : ""}`
            : placeholder}
        </span>
        <ChevronDown size={14} />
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
              <Search size={14} />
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
                      <Check size={14} />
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
