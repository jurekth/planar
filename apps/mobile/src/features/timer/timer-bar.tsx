import { activityIcon } from "@newfront/data/activity-icon";
import {
  comingPhaseEnds,
  usePhaseEnds,
  useRunning,
  useTimedActivity,
} from "@newfront/data/timer";
import { useSoundMix } from "@newfront/data/timer-sounds";
import type { Activity, Timer } from "@newfront/domain";
import { CoffeeIcon, SoundIcon } from "@newfront/ui/components/icons";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Pressable, StyleSheet, View } from "react-native";
import { IconButton } from "../../components/controls";
import { Icon } from "../../components/icon";
import { gutter } from "../../components/screen";
import { Text } from "../../components/text";
import { remind } from "../../components/toast";
import { useTheme } from "../../lib/theme";
import { ExpandedTimer } from "./expanded-timer";
import { planNotices } from "./notices";
import { chime, play, prepare, silenceAt } from "./playback";
import { StopTimer } from "./stop-timer";
import { QuickActions } from "./timer-buttons";

type Timed = { timer: Timer; item: Activity };
const player = { prepare, play };

/** The running timer, above the app's bottom bar. Nothing is there while none runs. */
export function TimerBar() {
  const timed = useTimedActivity();
  const running = timed?.running;
  /** Kept while its sheet is open, which outlasts the timer itself. */
  const [stopping, setStopping] = useState<Timed>();
  useNotices(running);
  const sheet = stopping && (
    <StopTimer {...stopping} onClose={() => setStopping(undefined)} />
  );
  return running ? (
    <RunningTimer
      key={running.timer.id}
      {...running}
      onStop={() => setStopping(running)}
    >
      {sheet}
    </RunningTimer>
  ) : (
    sheet
  );
}

/** A repeating plan goes on, so only what fits a long absence is announced. */
const maxNotices = 24;
/** Has the phone announce phases that end while the app is out of view. */
function useNotices(running: Timed | null | undefined) {
  const { timer, item } = running ?? {};
  const known = running !== undefined;
  useEffect(() => {
    if (!known) return;
    const update = () =>
      planNotices(
        timer && item ? comingPhaseEnds(timer, item, maxNotices) : [],
      );
    update();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") update();
    });
    return () => listener.remove();
  }, [known, timer, item?.name]);
  // Signing out takes the timer away.
  useEffect(() => () => planNotices([]), []);
}

/** The timer's strip and the whole of it. Its sounds end with it. */
function RunningTimer({
  timer,
  item,
  onStop,
  children,
}: Timed & {
  onStop: () => void;
  /** A sheet about the timer, on top of whichever view is open. */
  children: ReactNode;
}) {
  const theme = useTheme();
  const running = useRunning(timer, item);
  const { paused, done, resting, passed, failed } = running;
  const mix = useSoundMix(!paused && !done, player);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const [next] = comingPhaseEnds(timer, item, 1);
    // Sounds go on through breaks, so only a duration ends them.
    silenceAt(next && timer.plan?.rest === null ? next.at : Infinity);
  }, [timer]);

  const returned = useRef(0);
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") returned.current = Date.now();
    });
    return () => listener.remove();
  }, []);
  usePhaseEnds(timer, running, item, (notice) => {
    remind(notice);
    // What ended while the app was out of view was announced then.
    if (Date.now() - returned.current > 2000)
      chime().catch((error: unknown) =>
        console.warn("Couldn’t play the chime", error),
      );
  });

  const color = resting ? theme.series.neutral : theme.hues[item.color];
  return (
    <View style={{ backgroundColor: theme.card }}>
      <View style={[styles.track, { backgroundColor: theme.border }]}>
        {passed !== null && (
          <View
            style={[
              styles.passed,
              { width: `${passed * 100}%`, backgroundColor: color },
            ]}
          />
        )}
      </View>
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={running.label}
          accessibilityHint="Opens the timer"
          android_ripple={{ color: theme.pressed }}
          onPress={() => setExpanded(true)}
          style={styles.open}
        >
          <Icon
            of={resting ? CoffeeIcon : activityIcon(item)}
            size={20}
            color={color}
          />
          <View style={styles.name}>
            <Text weight="semibold" numberOfLines={1}>
              {running.name}
            </Text>
            <Text
              size="micro"
              tone={failed ? "danger" : "muted"}
              numberOfLines={1}
            >
              {failed ? "Couldn’t change it. Try again." : running.status}
            </Text>
          </View>
          <Text
            size="section"
            weight="semibold"
            tone={paused ? "muted" : "foreground"}
            style={styles.time}
          >
            {done ? "Done" : running.text}
          </Text>
        </Pressable>
        {mix.chosen.length > 0 && (
          <IconButton
            label="Turn off sounds"
            icon={SoundIcon}
            onPress={mix.clear}
          />
        )}
        <QuickActions running={running} onStop={onStop} />
      </View>
      {expanded ? (
        <ExpandedTimer
          running={running}
          item={item}
          mix={mix}
          onStop={onStop}
          onClose={() => setExpanded(false)}
        >
          {children}
        </ExpandedTimer>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 2 },
  passed: { height: 2 },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    height: 54,
    paddingRight: gutter - 10,
  },
  open: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 12,
    paddingLeft: gutter,
    paddingRight: 8,
  },
  name: { flex: 1 },
  time: { fontVariant: ["tabular-nums"] },
});
