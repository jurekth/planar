import {
  CalendarIcon,
  ChevronLeftIcon,
  DashboardIcon,
  HabitsIcon,
  HealthIcon,
  MealsIcon,
} from "@newfront/ui/components/icons";
import {
  Activity,
  memo,
  useDeferredValue,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { IconButton } from "../../components/controls";
import { Icon, type IconSource } from "../../components/icon";
import { gutter } from "../../components/screen";
import { Heading, Text } from "../../components/text";
import { ToastRegion } from "../../components/toast";
import { tick } from "../../lib/haptics";
import { useReducedMotion } from "../../lib/motion";
import {
  ScreenNavigation,
  useRoutes,
  type Destination,
} from "../../lib/navigation";
import { useTheme } from "../../lib/theme";
import { CalendarScreen } from "../calendar/calendar-screen";
import { ClinicalScreen } from "../clinical/clinical-screen";
import { ConnectionsScreen } from "../connections/connections-screen";
import { GoalsScreen } from "../goals/goals-screen";
import { HabitsScreen } from "../habits/habits-screen";
import { HealthScreen } from "../health/health-screen";
import { HomeScreen } from "../home/home-screen";
import { InsightsScreen } from "../insights/insights-screen";
import { MealsScreen } from "../meals/meals-screen";
import { NutritionScreen } from "../meals/nutrition-screen";
import { PeopleScreen } from "../people/people-screen";
import { PreferencesScreen } from "../preferences/preferences-screen";
import { ReviewScreen } from "../review/review-screen";
import { SearchButton } from "../search/search-button";
import { SleepScreen } from "../sleep/sleep-screen";
import { TimerBar } from "../timer/timer-bar";
import { TodoScreen } from "../todo/todo-screen";
import { WorkoutsScreen } from "../workouts/workouts-screen";
import { AccountButton } from "./account";

const screens: Record<Destination, ComponentType> = {
  "/dashboard": HomeScreen,
  "/habits": HabitsScreen,
  "/calendar": CalendarScreen,
  "/todo": TodoScreen,
  "/people": PeopleScreen,
  "/health": HealthScreen,
  "/sleep": SleepScreen,
  "/workouts": WorkoutsScreen,
  "/meals": MealsScreen,
  "/nutrition": NutritionScreen,
  "/clinical": ClinicalScreen,
  "/goals": GoalsScreen,
  "/insights": InsightsScreen,
  "/review": ReviewScreen,
  "/connections": ConnectionsScreen,
  "/preferences": PreferencesScreen,
};

type Tab = { to: Destination; label: string };
type Category = {
  label: string;
  icon: IconSource;
  tabs: [Tab, ...Tab[]];
  /** Its screens show the same day in different ways. */
  sharesDay?: boolean;
};
/** The web app's sidebar, grouped by what someone comes to do. */
const categories: Category[] = [
  {
    label: "Today",
    icon: DashboardIcon,
    tabs: [
      { to: "/dashboard", label: "Overview" },
      { to: "/review", label: "Week" },
      { to: "/insights", label: "Insights" },
    ],
  },
  {
    label: "Plan",
    icon: CalendarIcon,
    tabs: [
      { to: "/calendar", label: "Calendar" },
      { to: "/todo", label: "Todo" },
      { to: "/people", label: "People" },
    ],
  },
  {
    label: "Habits",
    icon: HabitsIcon,
    tabs: [
      { to: "/habits", label: "Habits" },
      { to: "/goals", label: "Goals" },
    ],
  },
  {
    label: "Health",
    icon: HealthIcon,
    tabs: [
      { to: "/health", label: "Overview" },
      { to: "/sleep", label: "Sleep" },
      { to: "/workouts", label: "Workouts" },
      { to: "/clinical", label: "Clinical" },
    ],
  },
  {
    label: "Nutrition",
    icon: MealsIcon,
    tabs: [
      { to: "/meals", label: "Diary" },
      { to: "/nutrition", label: "Nutrients" },
    ],
    sharesDay: true,
  },
];

export function Shell() {
  const theme = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const { current, actions } = useRoutes();
  const category = categories.find(({ tabs }) =>
    tabs.some(({ to }) => to === current),
  );
  /** Each category opens where it was left. */
  const left = useRef(new Map<Category, Destination>());
  useEffect(() => {
    if (category) left.current.set(category, current);
  }, [category, current]);
  function press(item: Category) {
    const first = item.tabs[0].to;
    if (item !== category) actions.visit(left.current.get(item) ?? first);
    else if (current !== first) actions.visit(first);
    else actions.restart(first);
  }
  return (
    <View style={[styles.fill, { paddingTop: top }]}>
      <TopBar category={category} />
      <View style={styles.fill}>
        <Pages />
        <Edge />
        <ToastRegion />
      </View>
      <TimerBar />
      <View
        accessibilityRole="tablist"
        style={[
          styles.bar,
          { borderTopColor: theme.border, paddingBottom: bottom },
        ]}
      >
        {categories.map((item) => (
          <CategoryTab
            key={item.label}
            {...item}
            selected={item === category}
            onPress={() => {
              tick();
              press(item);
            }}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * Every screen visited, each kept as it was left. The bars around them follow a
 * press at once, while a screen that takes longer to draw comes when it is ready.
 */
function Pages() {
  const routes = useRoutes();
  const { places, current } = useDeferredValue(routes);
  const leaving = current !== routes.current;
  const [opacity] = useState(() => new Animated.Value(1));
  useLayoutEffect(() => {
    if (!leaving) return;
    // Most screens are there before this shows.
    const animation = Animated.timing(opacity, {
      toValue: 0.4,
      delay: 120,
      duration: 120,
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      animation.stop();
      opacity.setValue(1);
    };
  }, [leaving, opacity]);
  return (
    <Animated.View style={[styles.fill, { opacity }]}>
      {(Object.keys(places) as Destination[]).map((to) => (
        <Page key={to} to={to} shown={to === current} />
      ))}
    </Animated.View>
  );
}

/** Draws again only when it comes or goes, and not with every change of place. */
const Page = memo(function Page({
  to,
  shown,
}: {
  to: Destination;
  shown: boolean;
}) {
  const Content = screens[to];
  return (
    <Activity mode={shown ? "visible" : "hidden"}>
      <Arrival>
        <ScreenNavigation to={to}>
          <Content />
        </ScreenNavigation>
      </Arrival>
    </Activity>
  );
});

/** Lets a screen rise into place each time it comes into view. */
function Arrival({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const [arrived] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useLayoutEffect(() => {
    if (reduced) {
      arrived.setValue(1);
      return;
    }
    const animation = Animated.timing(arrived, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      animation.stop();
      arrived.setValue(0);
    };
  }, [arrived, reduced]);
  return (
    <Animated.View
      style={[
        styles.fill,
        {
          opacity: arrived,
          transform: [
            {
              translateY: arrived.interpolate({
                inputRange: [0, 1],
                outputRange: [10, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Lets what scrolls away fade out below the bar. */
function Edge() {
  const { background } = useTheme();
  const fade = useId();
  return (
    <View pointerEvents="none" style={styles.edge}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={background} />
            <Stop offset="1" stopColor={background} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${fade})`} />
      </Svg>
    </View>
  );
}

function CategoryTab({
  label,
  icon,
  selected,
  onPress,
}: Category & { selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const color = selected ? theme.foreground : theme.muted;
  const [shown] = useState(() => new Animated.Value(selected ? 1 : 0));
  useEffect(() => {
    Animated.timing(shown, {
      toValue: selected ? 1 : 0,
      duration: reduced ? 0 : 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [shown, selected, reduced]);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={styles.tab}
    >
      <View style={styles.tabIcon}>
        <Animated.View
          style={[
            styles.pill,
            {
              backgroundColor: theme.control,
              opacity: shown,
              transform: [
                {
                  scaleX: shown.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.6, 1],
                  }),
                },
              ],
            },
          ]}
        />
        <Icon of={icon} size={22} color={color} tone={selected ? 0.32 : 0.12} />
      </View>
      <Text
        size="micro"
        weight={selected ? "semibold" : "medium"}
        color={color}
        maxFontSizeMultiplier={1.2}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** The category's screens, and what is within reach from all of them. */
function TopBar({ category }: { category?: Category }) {
  const { current, places, actions } = useRoutes();
  const scroller = useRef<ScrollViewInstance>(null);
  const starts = useRef(new Map<Destination, number>());
  useEffect(() => {
    const x = starts.current.get(current);
    if (x !== undefined) scroller.current?.scrollTo({ x: x - 64 });
  }, [current]);
  return (
    <View style={styles.top}>
      {category ? (
        <ScrollView
          // Another category's tabs start at their beginning.
          key={category.label}
          ref={scroller}
          horizontal
          accessibilityRole="tablist"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
        >
          {category.tabs.map(({ to, label }) => {
            const selected = to === current;
            return (
              <Pressable
                key={to}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onLayout={({ nativeEvent }) =>
                  starts.current.set(to, nativeEvent.layout.x)
                }
                onPress={() => {
                  tick();
                  if (selected) actions.restart(to);
                  else if (category.sharesDay)
                    actions.open(to, { day: places[current]?.day });
                  else actions.visit(to);
                }}
                style={styles.screen}
              >
                <Text
                  size="section"
                  weight="semibold"
                  tone={selected ? "foreground" : "muted"}
                  maxFontSizeMultiplier={1.2}
                  style={[styles.screenName, !selected && styles.other]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        // Settings are reached through the account button and left again.
        <View style={styles.page}>
          <IconButton
            label="Back"
            icon={ChevronLeftIcon}
            onPress={actions.back}
          />
          <Heading size="section">
            {current === "/connections" ? "Connections" : "Preferences"}
          </Heading>
        </View>
      )}
      <SearchButton />
      <AccountButton />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: {
    flexDirection: "row",
    alignItems: "center",
    height: 52,
    paddingRight: gutter - 4,
  },
  tabs: { alignItems: "center", paddingHorizontal: gutter - 8 },
  screen: { height: 52, paddingHorizontal: 8, justifyContent: "center" },
  // Four fit beside the buttons.
  screenName: { fontSize: 16.5 },
  other: { opacity: 0.75 },
  page: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingLeft: gutter - 10,
  },
  edge: { position: "absolute", top: 0, left: 0, right: 0, height: 10 },
  bar: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth },
  tab: {
    flex: 1,
    height: 66,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  tabIcon: {
    width: 58,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: { ...StyleSheet.absoluteFill, borderRadius: 16 },
});
