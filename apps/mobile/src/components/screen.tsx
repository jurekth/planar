import {
  createContext,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from "react";
import {
  Animated,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useReducedMotion } from "../lib/motion";
import { useNavigation } from "../lib/navigation";
import { useTheme } from "../lib/theme";
import { Button, Failure } from "./controls";
import { Icon, type IconSource } from "./icon";
import { Heading, Text } from "./text";

export const gutter = 16;

/** Loads everything again when pulled down. */
export function Refresh(
  props: Omit<ComponentProps<typeof RefreshControl>, "refreshing">,
) {
  const theme = useTheme();
  const cache = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  return (
    // The list it is given to passes in its content and style.
    <RefreshControl
      {...props}
      refreshing={refreshing}
      colors={[theme.foreground]}
      progressBackgroundColor={theme.popover}
      onRefresh={() => {
        setRefreshing(true);
        void cache
          .refetchQueries({ type: "active" })
          .finally(() => setRefreshing(false));
      }}
    />
  );
}

/** Whether something is already inside a screen, which gives it its edges. */
const Inside = createContext(false);

/** What a screen shows under the app's bar. Pulling it down loads everything again. */
export function Screen({
  children,
  ref,
}: {
  children: ReactNode;
  ref?: Ref<ScrollViewInstance>;
}) {
  const scroller = useRef<ScrollViewInstance>(null);
  useImperativeHandle(ref, () => scroller.current!);
  const { restarts } = useNavigation();
  const restarted = useRef(restarts);
  useEffect(() => {
    if (restarted.current === restarts) return;
    restarted.current = restarts;
    scroller.current?.scrollTo({ y: 0 });
  }, [restarts]);
  return (
    <ScrollView
      ref={scroller}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
      refreshControl={<Refresh />}
    >
      <Inside.Provider value>{children}</Inside.Provider>
    </ScrollView>
  );
}

/** Panels without their content, which hold a screen's place while it loads. */
export function Skeleton({ label }: { label: string }) {
  const theme = useTheme();
  const inside = useContext(Inside);
  const reduced = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    // What loads quickly shows nothing in between.
    const animation = Animated.sequence([
      Animated.delay(150),
      Animated.timing(pulse, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.loop(
        Animated.sequence(
          [0.5, 1].map((toValue) =>
            Animated.timing(pulse, {
              toValue: reduced ? 1 : toValue,
              duration: 700,
              useNativeDriver: true,
            }),
          ),
        ),
      ),
    ]);
    animation.start();
    return () => animation.stop();
  }, [pulse, reduced]);
  const fill = { backgroundColor: theme.card };
  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={[styles.skeleton, !inside && styles.content, { opacity: pulse }]}
    >
      <View style={[styles.bone, styles.boneTitle, fill]} />
      <View style={[styles.bone, styles.boneWide, fill]} />
      <View style={styles.bones}>
        <View style={[styles.bone, styles.boneHalf, fill]} />
        <View style={[styles.bone, styles.boneHalf, fill]} />
      </View>
      <View style={[styles.bone, styles.boneWide, fill]} />
    </Animated.View>
  );
}

/** Waits for a screen's data, and offers to try again if it can't be loaded. */
export function Loaded<Data>({
  label,
  query,
  children,
}: {
  /** What is loaded, as in "your todos". */
  label: string;
  query: {
    data: Data | undefined;
    isError: boolean;
    refetch: () => Promise<unknown>;
  };
  children: (data: Data) => ReactNode;
}) {
  if (query.data !== undefined) return children(query.data);
  return query.isError ? (
    <Failure
      title={`Couldn’t load ${label}`}
      onRetry={() => void query.refetch()}
    />
  ) : (
    <Skeleton label={`Loading ${label}`} />
  );
}

/** What the screen is showing, with the controls that change it. */
export function PageHead({
  title,
  children,
}: {
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View style={styles.head}>
      {typeof title === "string" ? (
        <Heading size="headline" numberOfLines={1} style={styles.title}>
          {title}
        </Heading>
      ) : (
        <View style={styles.title}>{title}</View>
      )}
      {children && <View style={styles.tools}>{children}</View>}
    </View>
  );
}

/** Says what is missing and offers the next step, if there is one. */
export function Empty({
  icon,
  title,
  hint,
  action,
  children,
}: {
  icon?: IconSource;
  title: string;
  hint?: string;
  action?: { label: string; onPress: () => void };
  children?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.empty}>
      {icon && <Icon of={icon} size={28} color={theme.muted} />}
      <Text size="section" weight="semibold" align="center">
        {title}
      </Text>
      {hint && (
        <Text tone="muted" align="center">
          {hint}
        </Text>
      )}
      {action && (
        <View style={styles.action}>
          <Button {...action} />
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: 12,
    paddingTop: 8,
    paddingBottom: 32,
    paddingHorizontal: gutter,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    minHeight: 40,
  },
  title: { flexShrink: 1 },
  tools: { flexDirection: "row", alignItems: "center", gap: 6 },
  skeleton: { gap: 12 },
  bone: { borderRadius: 22 },
  boneTitle: { width: 160, height: 28, marginVertical: 6, borderRadius: 10 },
  boneWide: { height: 148 },
  bones: { flexDirection: "row", gap: 12 },
  boneHalf: { flex: 1, height: 112 },
  empty: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    padding: 24,
  },
  action: { marginTop: 12 },
});
