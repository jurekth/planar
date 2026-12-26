import { useState } from "react";
import { platform } from "./orpc";
import { useProductWorkspace } from "./workspace";

/** Store only display choices and stable IDs, never personal entries or names. */
export function useDisplayPreference(name: string, initial = "") {
  const { workspaceId } = useProductWorkspace();
  const key = "planar:" + workspaceId + ":" + name;
  const [value, setValue] = useState(
    () => platform.preferences.get(key) ?? initial,
  );
  return [
    value,
    (next: string) => {
      platform.preferences.set(key, next);
      setValue(next);
    },
  ] as const;
}
