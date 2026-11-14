import { useNavigate } from "@tanstack/react-router";
import { Dialog } from "@newfront/ui/components/dialog";
import { CommandList, type CommandItem } from "@newfront/ui/components/command";
import {
  ActivityIcon,
  AgentsIcon,
  DeployIcon,
  HistoryIcon,
  InboxIcon,
  IssuesIcon,
  MyIssuesIcon,
  PipelineIcon,
  ProjectsIcon,
  RepositoriesIcon,
  SettingsIcon,
  TriggerIcon,
  WorkflowIcon,
} from "@newfront/ui/components/icons";
import { useProductWorkspace } from "@/features/workspace";
const destinations = [
  { to: "/attention", label: "Attention", icon: InboxIcon, group: "Navigate" },
  {
    to: "/my-issues",
    label: "My issues",
    icon: MyIssuesIcon,
    group: "Navigate",
  },
  { to: "/issues", label: "Issues", icon: IssuesIcon, group: "Navigate" },
  { to: "/projects", label: "Projects", icon: ProjectsIcon, group: "Navigate" },
  { to: "/agents", label: "Agents", icon: AgentsIcon, group: "Navigate" },
  {
    to: "/repositories",
    label: "Repositories",
    icon: RepositoriesIcon,
    group: "Navigate",
  },
  { to: "/activity", label: "Activity", icon: ActivityIcon, group: "Navigate" },
  {
    to: "/cicd",
    label: "CI/CD pipelines",
    icon: PipelineIcon,
    group: "Automation",
  },
  {
    to: "/cicd/environments",
    label: "Deployment environments",
    icon: DeployIcon,
    group: "Automation",
  },
  {
    to: "/triggers",
    label: "Triggers",
    icon: TriggerIcon,
    group: "Automation",
  },
  {
    to: "/workflows",
    label: "Workflows",
    icon: WorkflowIcon,
    group: "Automation",
  },
  {
    to: "/runs",
    label: "Runs",
    icon: HistoryIcon,
    group: "Automation",
  },
  {
    to: "/settings",
    label: "Workspace settings",
    icon: SettingsIcon,
    group: "Settings",
  },
  {
    to: "/preferences",
    label: "Preferences",
    icon: SettingsIcon,
    group: "Settings",
  },
] as const;
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate(),
    workspace = useProductWorkspace();
  const items: CommandItem[] = [
    ...destinations.map((item) => ({
      label: item.label,
      group: item.group,
      icon: <item.icon />,
      run: () => {
        void navigate({ to: item.to });
      },
    })),
    ...workspace.memberships
      .filter(
        (item) => item.organisation.id !== workspace.workspace.organisation.id,
      )
      .map((item) => ({
        label: `Switch to ${item.organisation.name}`,
        group: "Workspaces",
        icon: <ProjectsIcon />,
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
