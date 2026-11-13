import { Combobox } from "@base-ui/react/combobox";
import { Search, ArrowUpRight } from "lucide-react";
export type CommandItem = { label: string; run: () => void };
/** An inline combobox inside Dialog delegates option focus and filtering to Base UI. */
export function CommandList({
  items,
  onSelect,
}: {
  items: CommandItem[];
  onSelect: (item: CommandItem) => void;
}) {
  return (
    <Combobox.Root<CommandItem>
      items={items}
      open
      inline
      autoHighlight
      itemToStringLabel={(item) => item.label}
      onValueChange={(item) => {
        if (item) onSelect(item);
      }}
    >
      <div className="command-input">
        <Search size={18} />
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
        {(item: CommandItem) => (
          <Combobox.Item
            key={item.label}
            value={item}
            className="command-option"
          >
            <span>{item.label}</span>
            <ArrowUpRight size={14} />
          </Combobox.Item>
        )}
      </Combobox.List>
    </Combobox.Root>
  );
}
