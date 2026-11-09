import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { Dialog } from "@newfront/ui/components/dialog";
import { useProductWorkspace } from "@/features/workspace";

const destinations = [
  { to: "/projects", label: "Go to projects" },
  { to: "/attention", label: "Go to attention" },
  { to: "/tasks", label: "Go to tasks" },
  { to: "/workload", label: "Go to agents" },
  { to: "/repositories", label: "Go to repositories" },
  { to: "/team-settings", label: "Go to team settings" },
  { to: "/preferences", label: "Go to preferences" },
  { to: "/workflows", label: "Go to workflows" },
  { to: "/automations", label: "Go to automations" },
] as const;
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const workspace = useProductWorkspace();
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(0);
  const results = useRef<HTMLDivElement>(null);
  const id = useId();
  const actions = [
    ...destinations.map((item) => ({
      label: item.label,
      run: () => {
        void navigate({ to: item.to });
      },
    })),
    ...workspace.memberships.map((item) => ({
      label: `Switch organisation: ${item.organisation.name}`,
      run: () => workspace.selectWorkspace(item.organisation.id),
    })),
  ].filter((item) => item.label.toLowerCase().includes(search.toLowerCase()));
  useEffect(() => {
    results.current
      ?.querySelectorAll<HTMLElement>("[data-command]")
      [active]?.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <Dialog
      title="Search and commands"
      onClose={onClose}
      className="command-dialog"
    >
      <div className="command-input">
        <Search />
        <input
          data-autofocus
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setActive(0);
          }}
          placeholder="Search commands…"
          aria-label="Search commands"
          role="combobox"
          aria-expanded="true"
          aria-controls={id}
          aria-activedescendant={actions.length ? `${id}-${active}` : undefined}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setActive(
                (value) =>
                  (value +
                    (event.key === "ArrowDown" ? 1 : -1) +
                    actions.length) %
                  Math.max(actions.length, 1),
              );
            }
            if (event.key === "Enter") {
              event.preventDefault();
              const action = actions[active];
              if (action) {
                action.run();
                onClose();
              }
            }
          }}
        />
        <kbd>Esc</kbd>
      </div>
      <div ref={results} id={id} role="listbox" className="command-results">
        {actions.map((item, index) => (
          <button
            key={item.label}
            id={`${id}-${index}`}
            data-command
            role="option"
            aria-selected={active === index}
            tabIndex={-1}
            onMouseMove={() => setActive(index)}
            onClick={() => {
              item.run();
              onClose();
            }}
          >
            {item.label}
          </button>
        ))}
        {!actions.length && (
          <p className="menu-message">No matching commands</p>
        )}
      </div>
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
