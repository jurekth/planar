import type { RunningState } from "@newfront/data/timer";
import { duration, timerExtension } from "@newfront/domain";
import {
  PauseIcon,
  PlayIcon,
  SkipIcon,
  StopIcon,
} from "@newfront/ui/components/icons";
import { StyleSheet, View } from "react-native";
import { Button, IconButton } from "../../components/controls";

/** What pausing does now, or null once there is nothing left to pause. */
const pausing = ({ paused, done, adjust }: RunningState) =>
  done
    ? null
    : paused
      ? { label: "Resume", icon: PlayIcon, onPress: () => adjust("resume") }
      : { label: "Pause", icon: PauseIcon, onPress: () => adjust("pause") };

/** What is needed most, for the bar. */
export function QuickActions({
  running,
  onStop,
}: {
  running: RunningState;
  onStop: () => void;
}) {
  const pause = pausing(running);
  return (
    <>
      {pause && <IconButton {...pause} />}
      <IconButton label="Stop" icon={StopIcon} onPress={onStop} />
    </>
  );
}

/** Everything that can be done with a running timer. */
export function TimerActions({
  running,
  onStop,
}: {
  running: RunningState;
  onStop: () => void;
}) {
  const { plan, resting, done, adjust } = running;
  const pause = pausing(running);
  return (
    <View style={styles.actions}>
      <Button
        label="Stop"
        icon={StopIcon}
        variant={done ? "primary" : "secondary"}
        onPress={onStop}
      />
      {pause && <Button {...pause} />}
      {!!plan?.rest && (
        <Button
          label="Skip"
          icon={SkipIcon}
          variant="secondary"
          accessibilityLabel={resting ? "Skip break" : "Skip to break"}
          onPress={() => adjust("skip")}
        />
      )}
      {/* Adds time to whatever the timer counts down, a break included. */}
      {plan && (
        <Button
          label={"+" + duration(timerExtension)}
          variant="secondary"
          accessibilityLabel={`Add ${timerExtension} minutes`}
          onPress={() => adjust("extend")}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
});
