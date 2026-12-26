import type { destinations } from "@newfront/data/destinations";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { BackHandler } from "react-native";
import { useToday } from "./today";

/** Every screen. The web app shows a day's nutrition on its meals screen. */
export type Destination = (typeof destinations)[number]["to"] | "/nutrition";
/** What a screen is about. */
export type About = {
  /** The day it is on. Without one it follows today. */
  day?: string;
  /** The habit, todo or person it shows. */
  item?: string;
};

type Routes = {
  /** The screens Back returns through, ending with the one in view. */
  history: Destination[];
  /** What each screen visited so far is about. */
  places: Partial<Record<Destination, About>>;
  /** How often each screen was asked to start over. */
  restarts: Partial<Record<Destination, number>>;
};
const start: Destination = "/dashboard";

const RoutesContext = createContext<
  | (Routes & {
      current: Destination;
      actions: ReturnType<typeof makeActions>;
    })
  | null
>(null);
const Context = createContext<{
  place: About;
  restarts: number;
  /** Shows a screen for something, or as it starts. */
  open: (to: Destination, about?: About) => void;
  /** Changes what this screen is about. Back doesn't return to it. */
  replace: (about: About) => void;
} | null>(null);

function makeActions(update: (change: (routes: Routes) => Routes) => void) {
  const go = (to: Destination, about?: About) =>
    update((routes) => ({
      ...routes,
      history: [...routes.history.filter((other) => other !== to), to],
      places: {
        ...routes.places,
        [to]: about ?? routes.places[to] ?? {},
      },
    }));
  return {
    open: (to: Destination, about: About = {}) => go(to, about),
    /** Returns to a screen the way it was left. */
    visit: (to: Destination) => go(to),
    /** Leaves the screen in view. */
    back: () =>
      update((routes) => {
        const history = routes.history.slice(0, -1);
        return history.length
          ? { ...routes, history }
          : { ...routes, history: [start], places: { [start]: {} } };
      }),
    replace: (to: Destination, about: About) =>
      update((routes) => ({
        ...routes,
        places: { ...routes.places, [to]: about },
      })),
    /** Puts a screen back to its start and its top. */
    restart: (to: Destination) =>
      update((routes) => ({
        ...routes,
        places: { ...routes.places, [to]: {} },
        restarts: { ...routes.restarts, [to]: (routes.restarts[to] ?? 0) + 1 },
      })),
  };
}

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [routes, setRoutes] = useState<Routes>({
    history: [start],
    places: { [start]: {} },
    restarts: {},
  });
  const [actions] = useState(() => makeActions(setRoutes));
  const { length } = routes.history;
  const depth = useRef(length);
  depth.current = length;
  // The latest listener goes first, so this one is added once and never again:
  // a screen can then take Back for something it has open.
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      // At the first screen the system leaves the app.
      if (depth.current < 2) return false;
      actions.back();
      return true;
    });
    return () => listener.remove();
  }, [actions]);
  const value = useMemo(
    () => ({ ...routes, current: routes.history.at(-1)!, actions }),
    [routes, actions],
  );
  return (
    <RoutesContext.Provider value={value}>{children}</RoutesContext.Provider>
  );
}

/** All screens, for what stands around them. */
export function useRoutes() {
  const routes = useContext(RoutesContext);
  if (!routes) throw new Error("Missing navigation");
  return routes;
}

/** Tells everything inside which screen it is on. */
export function ScreenNavigation({
  to,
  children,
}: {
  to: Destination;
  children: ReactNode;
}) {
  const { places, restarts: all, actions } = useRoutes();
  const place = places[to]!;
  const restarts = all[to] ?? 0;
  const value = useMemo(
    () => ({
      place,
      restarts,
      open: actions.open,
      replace: (about: About) => actions.replace(to, about),
    }),
    [place, restarts, actions, to],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useNavigation() {
  const navigation = useContext(Context);
  if (!navigation) throw new Error("Not on a screen");
  return navigation;
}

/** The day the screen is on, and how to change it. `ahead` allows days to come. */
export function useDay({ ahead = false } = {}) {
  const { place, replace } = useNavigation();
  const today = useToday();
  const day = place.day && (ahead || place.day <= today) ? place.day : today;
  const setDay = (next: string) =>
    replace({ ...place, day: next === today ? undefined : next });
  return [day, setDay] as const;
}
