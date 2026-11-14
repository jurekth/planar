import { createContext, useContext, useState, type ReactNode } from "react";
import type { Bootstrap, Workspace } from "@/utils/orpc";
type WorkspaceContext = {
  identity: Bootstrap["identity"];
  memberships: Workspace[];
  workspace: Workspace;
  selectWorkspace: (id: string) => void;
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
  const workspace =
    bootstrap.memberships.find((w) => w.organisation.id === selectedId) ??
    bootstrap.memberships[0];
  if (!workspace) throw new Error("Workspace provider requires a membership");
  return (
    <Context.Provider
      value={{
        identity: bootstrap.identity,
        memberships: bootstrap.memberships,
        workspace,
        selectWorkspace: (id) => {
          const next = bootstrap.memberships.find(
            (w) => w.organisation.id === id,
          );
          if (!next) throw new Error("Unavailable workspace");
          setSelectedId(next.organisation.id);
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
