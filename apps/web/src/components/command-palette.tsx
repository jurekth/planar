import { useState } from "react";
import { useSearch } from "@newfront/data/search";
import { CommandList } from "@newfront/ui/components/command";
import { Dialog } from "@newfront/ui/components/dialog";
import { useOpenTarget } from "@/lib/open-target";

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const open = useOpenTarget();
  const [query, setQuery] = useState("");
  const { groups, problem } = useSearch(query);
  return (
    <Dialog
      title="Search and commands"
      onClose={onClose}
      className="command-dialog"
    >
      <CommandList
        query={query}
        onQueryChange={setQuery}
        groups={groups.map(({ title, items }) => ({
          value: title,
          items: items.map(({ icon: Icon, ...item }) => ({
            ...item,
            icon: <Icon />,
          })),
        }))}
        problem={problem}
        onSelect={({ target }) => {
          open(target);
          onClose();
        }}
      />
      <footer className="command-footer">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> Navigate
        </span>
        <span>
          <kbd>↵</kbd> Open
        </span>
      </footer>
    </Dialog>
  );
}
