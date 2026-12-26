import { createContext, useContext } from "react";
import type { Bootstrap } from "./orpc";

const Context = createContext<Bootstrap | null>(null);
export const ProductWorkspaceProvider = Context.Provider;
/** The signed-in account's workspace, which every request names. */
export function useProductWorkspace() {
  const workspace = useContext(Context);
  if (!workspace) throw new Error("Missing workspace");
  return workspace;
}
