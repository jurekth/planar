import type { ReactNode } from "react";
import { Combobox } from "@base-ui/react/combobox";
import { SearchIcon } from "./icons";
type CommandItem = {
  id: string;
  label: string;
  /** A short aside, such as a date. */
  detail?: string;
  icon?: ReactNode;
};
/** Items listed together under a heading. */
type CommandGroup<Item> = { value: string; items: Item[] };
/** An inline combobox inside Dialog delegates option focus to Base UI. */
export function CommandList<Item extends CommandItem>({
  query,
  onQueryChange,
  groups,
  problem,
  onSelect,
}: {
  query: string;
  onQueryChange: (query: string) => void;
  /** What matches the query. */
  groups: CommandGroup<Item>[];
  /** Says why results may be missing. */
  problem?: string | null;
  onSelect: (item: Item) => void;
}) {
  return (
    <Combobox.Root<CommandGroup<Item>>
      items={groups}
      filter={null}
      inputValue={query}
      onInputValueChange={onQueryChange}
      open
      inline
      autoHighlight
      itemToStringLabel={(item) => (item as unknown as Item).label}
      onValueChange={(item) => {
        if (item) onSelect(item as unknown as Item);
      }}
    >
      <div className="command-input">
        <SearchIcon size={18} />
        <Combobox.Input
          data-autofocus
          placeholder="Search…"
          aria-label="Search"
        />
        <kbd>Esc</kbd>
      </div>
      <Combobox.Empty className="menu-message">No results</Combobox.Empty>
      {problem && (
        <p role="alert" className="menu-message">
          {problem}
        </p>
      )}
      <Combobox.List className="command-results">
        {(group: CommandGroup<Item>) => (
          <Combobox.Group
            key={group.value}
            items={group.items}
            className="command-group"
          >
            <Combobox.GroupLabel className="command-group-label">
              {group.value}
            </Combobox.GroupLabel>
            <Combobox.Collection>
              {(item: Item) => (
                <Combobox.Item
                  key={item.id}
                  value={item}
                  className="command-option"
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.detail && <small>{item.detail}</small>}
                </Combobox.Item>
              )}
            </Combobox.Collection>
          </Combobox.Group>
        )}
      </Combobox.List>
    </Combobox.Root>
  );
}
