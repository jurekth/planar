import { activityIcon } from "@newfront/data/activity-icon";
import type { RunningState } from "@newfront/data/timer";
import type { SoundMix } from "@newfront/data/timer-sounds";
import { roundsPerSet, type Activity } from "@newfront/domain";
import { CloseIcon, CoffeeIcon } from "@newfront/ui/components/icons";
import { useKeepAwake } from "expo-keep-awake";
import type { ReactNode } from "react";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Circle, G } from "react-native-svg";
import { IconButton, Problem } from "../../components/controls";
import { Gauge, Meter, soft } from "../../components/figures";
import { Icon } from "../../components/icon";
import { Panel } from "../../components/panel";
import { gutter } from "../../components/screen";
import { Heading, Text } from "../../components/text";
import { ToastRegion } from "../../components/toast";
import { useReducedMotion } from "../../lib/motion";
import { useTheme } from "../../lib/theme";
import { SoundMixer } from "./sound-mixer";
import { TimerActions } from "./timer-buttons";

const dial = 288;

/** The timer over the whole screen, with sounds. The screen stays on. */
export function ExpandedTimer({
  running,
  item,
  mix,
  onStop,
  onClose,
  children,
}: {
  running: RunningState;
  item: Activity;
  mix: SoundMix;
  onStop: () => void;
  onClose: () => void;
  /** A sheet on top. */
  children: ReactNode;
}) {
  useKeepAwake();
  const theme = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const still = useReducedMotion();
  const { plan, resting, round, name, text, passed, status, paused, failed } =
    running;
  const own = theme.hues[item.color];
  // Breaks aren't counted, so they go without the habit's color.
  const color = resting ? theme.series.neutral : own;
  const ended = (round % roundsPerSet) + (resting ? 1 : 0);
  // Without an end there is no ring, and the time takes its room.
  const size =
    dial *
    (text.length > 5
      ? passed === null
        ? 0.22
        : 0.18
      : passed === null
        ? 0.34
        : 0.25);
  const figure = (
    <>
      <Text
        weight="semibold"
        tone={paused ? "muted" : "foreground"}
        maxFontSizeMultiplier={1}
        style={[styles.time, { fontSize: size, lineHeight: size * 1.15 }]}
      >
        {text}
      </Text>
      <Text tone="muted" align="center" style={styles.status}>
        {status}
      </Text>
    </>
  );
  return (
    <Modal
      statusBarTranslucent
      navigationBarTranslucent
      animationType={still ? "none" : "slide"}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.fill,
          {
            paddingTop: top,
            paddingBottom: bottom,
            backgroundColor: theme.background,
          },
        ]}
      >
        <View style={styles.head}>
          <Icon
            of={resting ? CoffeeIcon : activityIcon(item)}
            size={24}
            color={color}
          />
          <Heading size="title" numberOfLines={1} style={styles.fill}>
            {name}
          </Heading>
          <IconButton label="Close" icon={CloseIcon} onPress={onClose} />
        </View>
        <View style={styles.fill}>
          <ScrollView contentContainerStyle={styles.content}>
            <Panel style={styles.face}>
              {passed === null ? (
                <View style={styles.endless}>{figure}</View>
              ) : (
                <Gauge
                  size={dial}
                  arcs={<Ring color={color} length={passed} />}
                >
                  {figure}
                </Gauge>
              )}
              <TimerActions running={running} onStop={onStop} />
              {failed && (
                <Problem>Couldn’t change the timer. Try again.</Problem>
              )}
            </Panel>
            {plan?.longRest && (
              <Panel
                title="Rounds"
                style={styles.card}
                aside={
                  <Text size="mini" tone="muted">
                    {ended} of {roundsPerSet} until a long break
                  </Text>
                }
              >
                <View style={styles.rounds}>
                  {Array.from({ length: roundsPerSet }, (_, i) => (
                    <View key={i} style={styles.fill}>
                      <Meter
                        color={own}
                        value={
                          i < ended ? 1 : i > ended || resting ? 0 : passed!
                        }
                      />
                    </View>
                  ))}
                </View>
              </Panel>
            )}
            <SoundMixer mix={mix} color={own} />
          </ScrollView>
          {/* The one below is covered. */}
          <ToastRegion />
        </View>
      </View>
      {children}
    </Modal>
  );
}

const width = 12;
const radius = 100 - width / 2;
const around = 2 * Math.PI * radius;
function Ring({ color, length }: { color: string; length: number }) {
  return (
    <G fill="none" strokeWidth={width}>
      <Circle r={radius} stroke={soft(color)} />
      {length > 0 && (
        <Circle
          r={radius}
          stroke={color}
          strokeLinecap="round"
          // Round ends reach past the line.
          strokeDasharray={[Math.max(0.01, length * around - width), around]}
          transform={`rotate(${(width / 2 / around) * 360 - 90})`}
        />
      )}
    </G>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 56,
    paddingLeft: gutter,
    paddingRight: gutter - 10,
  },
  content: {
    flexGrow: 1,
    gap: 12,
    paddingBottom: gutter,
    paddingHorizontal: gutter,
  },
  face: {
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
    paddingVertical: 24,
  },
  endless: { alignItems: "center", justifyContent: "center", height: dial },
  time: { fontVariant: ["tabular-nums"], letterSpacing: -2 },
  status: { maxWidth: dial * 0.68 },
  card: { flexGrow: 0 },
  rounds: { flexDirection: "row", gap: 4 },
});
