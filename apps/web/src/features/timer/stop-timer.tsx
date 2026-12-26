import type { Activity, Timer } from "@newfront/domain";
import { activityIcon } from "@newfront/data/activity-icon";
import { todayKey } from "@newfront/data/days";
import { useStopTimer } from "@newfront/data/timer-stop";
import { Amount } from "@/components/amount";
import { DatePicker } from "@/components/date-picker";
import { toast } from "@/components/toast";
import { Editor } from "@/features/dashboard/editors";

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
  const Icon = activityIcon(item);
  const draft = useStopTimer(timer, item, (added) => {
    if (added) toast(added);
    onClose();
  });
  return (
    <Editor
      title="Stop timer"
      saveLabel="Add time"
      ready
      pending={draft.pending}
      error={draft.error}
      disabled={!draft.ready}
      onClose={onClose}
      remove={{ label: "Discard", run: draft.discard }}
      onSubmit={draft.save}
    >
      <header className="timer-head">
        <Icon className="entry-icon" size={22} />
        <div>
          <strong>{item.name}</strong>
          <small>{draft.started}</small>
        </div>
        <DatePicker
          label="Day"
          max={todayKey()}
          value={draft.day}
          onChange={draft.setDay}
        />
      </header>
      {draft.room > 0 && (
        <Amount
          label="Duration"
          time
          value={draft.minutes}
          onChange={draft.setMinutes}
          reach={draft.reach}
          step={draft.step}
          max={draft.room}
          disabled={draft.pending}
        >
          {draft.note}
        </Amount>
      )}
      {draft.problem && <p role="alert">{draft.problem}</p>}
    </Editor>
  );
}
