import {
  CalendarIcon,
  ClinicalIcon,
  ConnectionsIcon,
  DashboardIcon,
  GoalsIcon,
  HabitsIcon,
  HealthIcon,
  InsightsIcon,
  MealsIcon,
  PeopleIcon,
  PreferencesIcon,
  ReviewIcon,
  SleepIcon,
  TodoIcon,
  WorkoutsIcon,
} from "@newfront/ui/components/icons";

/** Every screen, in the order the sidebar and search list them. */
export const destinations = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: DashboardIcon,
    group: "Navigate",
  },
  { to: "/habits", label: "Habits", icon: HabitsIcon, group: "Navigate" },
  { to: "/calendar", label: "Calendar", icon: CalendarIcon, group: "Navigate" },
  { to: "/todo", label: "Todo", icon: TodoIcon, group: "Navigate" },
  { to: "/people", label: "People", icon: PeopleIcon, group: "Navigate" },
  { to: "/health", label: "Health", icon: HealthIcon, group: "Navigate" },
  { to: "/sleep", label: "Sleep", icon: SleepIcon, group: "Navigate" },
  { to: "/workouts", label: "Workouts", icon: WorkoutsIcon, group: "Navigate" },
  { to: "/meals", label: "Nutrition", icon: MealsIcon, group: "Navigate" },
  { to: "/clinical", label: "Clinical", icon: ClinicalIcon, group: "Navigate" },
  { to: "/goals", label: "Goals", icon: GoalsIcon, group: "Navigate" },
  { to: "/insights", label: "Insights", icon: InsightsIcon, group: "Navigate" },
  {
    to: "/review",
    label: "Weekly review",
    icon: ReviewIcon,
    group: "Navigate",
  },
  {
    to: "/connections",
    label: "Connections",
    icon: ConnectionsIcon,
    group: "Navigate",
  },
  {
    to: "/preferences",
    label: "Preferences",
    icon: PreferencesIcon,
    group: "Navigate",
  },
] as const;

/** A screen, and what to show on it. */
export type Target = {
  to: (typeof destinations)[number]["to"];
  day?: string;
  /** The todo or person it shows. */
  item?: string;
};
