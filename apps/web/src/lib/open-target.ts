import type { Target } from "@newfront/data/destinations";
import { useNavigate } from "@tanstack/react-router";

/** Opens a screen for what search or a notification points at. */
export function useOpenTarget() {
  const navigate = useNavigate();
  return ({ to, day, item }: Target) => {
    switch (to) {
      case "/calendar":
        return void navigate({ to, search: { day } });
      case "/todo":
        return void navigate({ to, search: { todo: item } });
      case "/people":
        return void navigate({ to, search: { person: item } });
      default:
        return void navigate({ to });
    }
  };
}
