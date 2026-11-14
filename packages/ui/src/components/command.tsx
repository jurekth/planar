import type { ReactNode } from "react";
import { Combobox } from "@base-ui/react/combobox";
import { SearchIcon } from "./icons";
export type CommandItem = {
  label: string;
  run: () => void;
  icon?: ReactNode;
  /** Items sharing a group are listed together under its heading. */
  group?: string;
};
type CommandGroup = { value: string; items: CommandItem[] };
/** Preserves first-seen group order; ungrouped items share one unlabeled group. */
function groupItems(items: CommandItem[]): CommandGroup[] {
  const groups = new Map<string, CommandItem[]>();
  for (const item of items)
    groups.set(item.group ?? "", [
      ...(groups.get(item.group ?? "") ?? []),
      item,
    ]);
  return [...groups].map(([value, items]) => ({ value, items }));
}
/** An inline combobox inside Dialog delegates option focus and filtering to Base UI. */
export function CommandList({
  items,
  onSelect,
}: {
  items: CommandItem[];
  onSelect: (item: CommandItem) => void;
}) {
  return (
    <Combobox.Root<CommandGroup>
      items={groupItems(items)}
      open
      inline
      autoHighlight
      itemToStringLabel={(item) => (item as unknown as CommandItem).label}
      onValueChange={(item) => {
        if (item) onSelect(item as unknown as CommandItem);
      }}
    >
      <div className="command-input">
        <SearchIcon size={18} />
        <Combobox.Input
          data-autofocus
          placeholder="Search commands…"
          aria-label="Search commands"
        />
        <kbd>Esc</kbd>
      </div>
      <Combobox.Empty className="menu-message">
        No matching commands
      </Combobox.Empty>
      <Combobox.List className="command-results">
        {(group: CommandGroup) => (
          <Combobox.Group
            key={group.value}
            items={group.items}
            className="command-group"
          >
            {group.value && (
              <Combobox.GroupLabel className="command-group-label">
                {group.value}
              </Combobox.GroupLabel>
            )}
            <Combobox.Collection>
              {(item: CommandItem) => (
                <Combobox.Item
                  key={item.label}
                  value={item}
                  className="command-option"
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Combobox.Item>
              )}
            </Combobox.Collection>
          </Combobox.Group>
        )}
      </Combobox.List>
    </Combobox.Root>
  );
}
