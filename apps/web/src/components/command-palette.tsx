import { useNavigate } from "@tanstack/react-router";
import { Dialog } from "@newfront/ui/components/dialog";
import { CommandList } from "@newfront/ui/components/command";
import { useProductWorkspace } from "@/features/workspace";
const destinations = [
  { to: "/my-issues", label: "My issues" },
  { to: "/issues", label: "Go to issues" },
  { to: "/attention", label: "Go to attention" },
  { to: "/projects", label: "Projects" },
  { to: "/agents", label: "Agents" },
  { to: "/triggers", label: "Triggers" },
  { to: "/workflows", label: "Workflows" },
  { to: "/repositories", label: "Repositories" },
  { to: "/activity", label: "Go to activity" },
  { to: "/settings", label: "Workspace settings" },
  { to: "/preferences", label: "Preferences" },
] as const;
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate(),
    workspace = useProductWorkspace();
  const items = [
    ...destinations.map((item) => ({
      label: item.label,
      run: () => {
        void navigate({ to: item.to });
      },
    })),
    ...workspace.memberships.map((item) => ({
      label: `Switch workspace: ${item.organisation.name}`,
      run: () => workspace.selectWorkspace(item.organisation.id),
    })),
  ];
  return (
    <Dialog
      title="Search and commands"
      onClose={onClose}
      className="command-dialog"
    >
      <CommandList
        items={items}
        onSelect={(item) => {
          item.run();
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
