import { activityIcon } from "@newfront/data/activity-icon";
import { todayKey } from "@newfront/data/days";
import { useStopTimer } from "@newfront/data/timer-stop";
import type { Activity, Timer } from "@newfront/domain";
import { StyleSheet, View } from "react-native";
import { Amount } from "../../components/amount";
import { Problem } from "../../components/controls";
import { Icon } from "../../components/icon";
import { DatePicker } from "../../components/pickers";
import { Editor } from "../../components/sheet";
import { Text } from "../../components/text";
import { toast } from "../../components/toast";
import { useTheme } from "../../lib/theme";

/** Reviews the measured time before adding it to a day. Closing keeps it running. */
export function StopTimer({
  timer,
  item,
  onClose,
}: {
  timer: Timer;
  item: Activity;
  onClose: () => void;
}) {
  const color = useTheme().hues[item.color];
  const draft = useStopTimer(timer, item, (added) => {
    if (added) toast(added);
    onClose();
  });
  return (
    <Editor
      title="Stop timer"
      saveLabel="Add time"
      pending={draft.pending}
      error={draft.error}
      disabled={!draft.ready}
      onClose={onClose}
      remove={{ label: "Discard", run: draft.discard }}
      onSubmit={draft.save}
    >
      <View style={styles.head}>
        <Icon of={activityIcon(item)} size={24} color={color} />
        <View style={styles.fill}>
          <Text weight="semibold" numberOfLines={1}>
            {item.name}
          </Text>
          <Text size="mini" tone="muted">
            {draft.started}
          </Text>
        </View>
        <DatePicker
          label="Day"
          max={todayKey()}
          value={draft.day}
          onChange={draft.setDay}
        />
      </View>
      {draft.room > 0 && (
        <Amount
          label="Duration"
          time
          value={draft.minutes}
          onChange={draft.setMinutes}
          reach={draft.reach}
          step={draft.step}
          max={draft.room}
          color={color}
          disabled={draft.pending}
        >
          {draft.note}
        </Amount>
      )}
      {draft.problem && <Problem>{draft.problem}</Problem>}
    </Editor>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
});
