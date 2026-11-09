import { createContext, useContext, useState, type ReactNode } from "react";
import type { Bootstrap, Workspace } from "@/utils/orpc";

type WorkspaceContext = {
  identity: Bootstrap["identity"];
  memberships: Workspace[];
  workspace: Workspace;
  selectWorkspace: (id: string) => void;
  teamId: string;
  selectTeam: (id: string) => void;
};
const Context = createContext<WorkspaceContext | null>(null);
export function ProductWorkspaceProvider({
  bootstrap,
  children,
}: {
  bootstrap: Bootstrap;
  children: ReactNode;
}) {
  const [selectedId, setSelectedId] = useState(
    bootstrap.memberships[0]?.organisation.id,
  );
  const [teamId, setTeamId] = useState("all");
  const workspace =
    bootstrap.memberships.find((w) => w.organisation.id === selectedId) ??
    bootstrap.memberships[0];
  if (!workspace) throw new Error("Workspace provider requires a membership");
  const selectedTeam = workspace.teams.some((t) => t.id === teamId)
    ? teamId
    : "all";
  return (
    <Context.Provider
      value={{
        identity: bootstrap.identity,
        memberships: bootstrap.memberships,
        workspace,
        teamId: selectedTeam,
        selectWorkspace: (id) => {
          const selected = bootstrap.memberships.find(
            (w) => w.organisation.id === id,
          );
          if (!selected) throw new Error("Unavailable workspace");
          setSelectedId(selected.organisation.id);
          setTeamId("all");
        },
        selectTeam: (id) => {
          if (id !== "all" && !workspace.teams.some((t) => t.id === id))
            throw new Error("Unavailable team");
          setTeamId(id);
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useProductWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error("ProductWorkspaceProvider missing");
  return value;
}
