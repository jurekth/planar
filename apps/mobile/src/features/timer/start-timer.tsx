import { activityIcon } from "@newfront/data/activity-icon";
import { useTimedActivity, useTimerStart } from "@newfront/data/timer";
import {
  commonLengths,
  commonRhythms,
  timerModes,
  useTimerForm,
} from "@newfront/data/timer-form";
import { duration, minutesPerDay, type Activity } from "@newfront/domain";
import { PlayIcon, TimerIcon } from "@newfront/ui/components/icons";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Amount, FigureInput } from "../../components/amount";
import {
  Button,
  Chip,
  IconButton,
  Problem,
  Row,
  Segmented,
  Switch,
} from "../../components/controls";
import { Select } from "../../components/pickers";
import { Sheet } from "../../components/sheet";
import { fonts, Text } from "../../components/text";
import { allowNotices } from "./notices";

/** Opens what it takes to start the timer. It is gone while one runs. */
export function StartTimer() {
  const timed = useTimedActivity();
  const [open, setOpen] = useState(false);
  if (!timed || timed.running || !timed.items.length) return null;
  return (
    <>
      <IconButton
        filled
        label="Start timer"
        icon={TimerIcon}
        onPress={() => setOpen(true)}
      />
      {open && (
        <TimerSheet items={timed.items} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

/** Chooses what to time and for how long. It opens on what was chosen last. */
function TimerSheet({
  items,
  onClose,
}: {
  items: Activity[];
  onClose: () => void;
}) {
  const { item, choose, pending, problem, start } = useTimerStart(items);
  const { mode, length, rhythm, longBreak, ...form } = useTimerForm();
  return (
    <Sheet
      title="Start timer"
      onClose={onClose}
      footer={
        <>
          {problem && <Problem>{problem}</Problem>}
          <Button
            label={pending ? "Starting…" : "Start"}
            icon={PlayIcon}
            disabled={pending || !form.ready}
            onPress={() => {
              const plan = form.plan();
              if (plan)
                allowNotices().catch((error: unknown) =>
                  console.warn("Couldn’t ask to show notices", error),
                );
              start(plan);
            }}
          />
        </>
      }
    >
      <Select
        label="Activity"
        value={item?.id}
        onChange={choose}
        disabled={pending}
        options={items.map((item) => ({
          value: item.id,
          label: item.name,
          icon: activityIcon(item),
        }))}
      />
      <Segmented
        label="Timer type"
        options={timerModes}
        value={mode}
        onChange={form.setMode}
        disabled={pending}
      />
      {/* As tall as the tallest of them, so the choice of type stays in place. */}
      <View style={styles.plan}>
        {mode === "duration" ? (
          <>
            <Amount
              label="Duration"
              time
              value={length}
              onChange={form.setLength}
              reach={60}
              step={5}
              max={minutesPerDay}
              disabled={pending}
            />
            <View style={styles.common}>
              {commonLengths.map((minutes) => (
                <Chip
                  key={minutes}
                  label={duration(minutes)}
                  selected={minutes === length}
                  disabled={pending}
                  onPress={() => form.setLength(minutes)}
                />
              ))}
            </View>
          </>
        ) : mode === "pomodoro" ? (
          <>
            <View style={styles.rhythm}>
              {(["focus", "rest"] as const).map((part) => {
                const label = part === "focus" ? "Focus" : "Break";
                return (
                  <View key={part} style={styles.part}>
                    <FigureInput
                      label={label}
                      time
                      min={1}
                      max={minutesPerDay}
                      value={rhythm[part]}
                      onChange={(minutes) =>
                        form.setRhythm({ ...rhythm, [part]: minutes })
                      }
                      style={styles.figure}
                    />
                    <Text size="mini" tone="muted" align="center">
                      {label}
                    </Text>
                  </View>
                );
              })}
            </View>
            <View style={styles.common}>
              {commonRhythms.map((common) => (
                <Chip
                  key={common.focus}
                  label={`${common.focus} / ${common.rest}`}
                  selected={
                    rhythm.focus === common.focus && rhythm.rest === common.rest
                  }
                  disabled={pending}
                  onPress={() => form.setRhythm(common)}
                />
              ))}
            </View>
            <Row label="Long break" note={longBreak.note}>
              <Switch
                label="Long break"
                value={longBreak.on}
                disabled={pending}
                onChange={longBreak.set}
              />
            </Row>
          </>
        ) : (
          <Text tone="muted" align="center">
            Counts up until you stop it.
          </Text>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  plan: { justifyContent: "center", gap: 16, minHeight: 208 },
  common: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  rhythm: { flexDirection: "row", gap: 12 },
  part: { flex: 1, gap: 6 },
  figure: {
    minHeight: 64,
    borderRadius: 18,
    fontSize: 28,
    fontFamily: fonts.semibold,
    textAlign: "center",
  },
});
