import {
  attentionToRun,
  runToAttention,
  attentionFromRun,
} from "@/lib/checkpoints";
import {
  createContext,
  useContext,
  useState,
  type Dispatch,
  type SetStateAction,
  type ReactNode,
} from "react";
import * as fixtures from "./workspace";
import {
  workflows as initialWorkflows,
  workflowVersions as initialVersions,
  workflowRuns as initialRuns,
} from "./workflows";
import { useMockMode } from "./mode";
import type {
  Activity,
  AttentionItem,
  Automation,
  AutomationRun,
  Member,
  NotificationPreferences,
  Team,
  WorkflowDefinition,
  WorkflowVersion,
  WorkflowRun,
} from "@/types/workspace";
type Store = {
  workflows: WorkflowDefinition[];
  setWorkflows: Dispatch<SetStateAction<WorkflowDefinition[]>>;
  versions: WorkflowVersion[];
  setVersions: Dispatch<SetStateAction<WorkflowVersion[]>>;
  workflowRuns: WorkflowRun[];
  setWorkflowRuns: Dispatch<SetStateAction<WorkflowRun[]>>;
  mock: boolean;
  teamId: string;
  setTeamId: Dispatch<SetStateAction<string>>;
  userId: string;
  setUserId: Dispatch<SetStateAction<string>>;
  currentUser: Member;
  members: Member[];
  setMembers: Dispatch<SetStateAction<Member[]>>;
  teams: Team[];
  setTeams: Dispatch<SetStateAction<Team[]>>;
  attention: AttentionItem[];
  setAttention: Dispatch<SetStateAction<AttentionItem[]>>;
  activities: Activity[];
  setActivities: Dispatch<SetStateAction<Activity[]>>;
  automations: Automation[];
  setAutomations: Dispatch<SetStateAction<Automation[]>>;
  automationRuns: AutomationRun[];
  setAutomationRuns: Dispatch<SetStateAction<AutomationRun[]>>;
  notifications: NotificationPreferences[];
  setNotifications: Dispatch<SetStateAction<NotificationPreferences[]>>;
  paused: boolean;
  setPaused: Dispatch<SetStateAction<boolean>>;
};
const Context = createContext<Store | null>(null);
/** Mock mutations are React state only. No endpoint is called or implied. */
export function FixtureWorkspaceProvider({
  children,
}: {
  children: ReactNode;
}) {
  const mock = useMockMode();
  if (!mock) throw new Error("Fixtures require the explicit mock switch");
  const [workflows, setWorkflows] = useState(initialWorkflows);
  const [versions, setVersions] = useState(initialVersions);
  const [checkpoints, setCheckpoints] = useState({
    attention: fixtures.attention,
    workflowRuns: initialRuns,
  });
  const { attention, workflowRuns } = checkpoints;
  const setAttention: Dispatch<SetStateAction<AttentionItem[]>> = (action) =>
    setCheckpoints((previous) => {
      const attention =
        typeof action === "function" ? action(previous.attention) : action;
      const workflowRuns = previous.workflowRuns.map((run) =>
        attentionToRun(run, attention),
      );
      return { attention, workflowRuns };
    });
  const setWorkflowRuns: Dispatch<SetStateAction<WorkflowRun[]>> = (action) =>
    setCheckpoints((previous) => {
      const workflowRuns =
        typeof action === "function" ? action(previous.workflowRuns) : action;
      const attention = previous.attention.map((item) =>
        runToAttention(item, workflowRuns),
      );
      for (const run of workflowRuns) {
        const definition =
          run.definitionSnapshot ||
          versions.find(
            (v) => v.workflowId === run.workflowId && v.version === run.version,
          )?.definition;
        if (!definition) continue;
        for (const item of attentionFromRun(run, definition)) {
          if (
            !attention.some(
              (i) =>
                i.origin.runId === run.id &&
                i.origin.nodeId === item.origin.nodeId,
            )
          )
            attention.push(item);
        }
      }
      return { attention, workflowRuns };
    });
  const [teamId, setTeamId] = useState("all");
  const [userId, setUserId] = useState("maya");
  const [members, setMembers] = useState(fixtures.members);
  const [teams, setTeams] = useState(fixtures.teams);
  const [activities, setActivities] = useState(fixtures.activities);
  const [automations, setAutomations] = useState(fixtures.automations);
  const [automationRuns, setAutomationRuns] = useState(fixtures.automationRuns);
  const [notifications, setNotifications] = useState(fixtures.notifications);
  const [paused, setPaused] = useState(false);
  return (
    <Context.Provider
      value={{
        workflows: mock ? workflows : [],
        setWorkflows,
        versions: mock ? versions : [],
        setVersions,
        workflowRuns: mock ? workflowRuns : [],
        setWorkflowRuns,
        mock,
        teamId,
        setTeamId,
        userId,
        setUserId,
        currentUser: members.find((m) => m.id === userId)!,
        members: mock ? members : [],
        setMembers,
        teams: mock ? teams : [],
        setTeams,
        attention: mock ? attention : [],
        setAttention,
        activities: mock ? activities : [],
        setActivities,
        automations: mock ? automations : [],
        setAutomations,
        automationRuns: mock ? automationRuns : [],
        setAutomationRuns,
        notifications: mock ? notifications : [],
        setNotifications,
        paused,
        setPaused,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw Error("WorkspaceProvider missing");
  return value;
}
