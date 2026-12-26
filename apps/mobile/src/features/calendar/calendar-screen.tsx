import type { CalendarEvent } from "@newfront/domain";
import {
  calendarPage,
  calendarViews,
  suggestedSpan,
  useCalendarEditing,
  type CalendarView,
} from "@newfront/data/calendar";
import { todayKey } from "@newfront/data/days";
import { useDisplayPreference } from "@newfront/data/display-preference";
import { newKey, occurrencesBetween, useEvents } from "@newfront/data/events";
import { useNow } from "@newfront/data/now";
import { useTodos } from "@newfront/data/todos";
import { PlusIcon } from "@newfront/ui/components/icons";
import { StyleSheet, View } from "react-native";
import {
  Button,
  IconButton,
  Problem,
  Segmented,
} from "../../components/controls";
import { DayLinks } from "../../components/day-links";
import { DateSteps, DateTitle } from "../../components/pickers";
import { gutter, Loaded } from "../../components/screen";
import { Confirm } from "../../components/sheet";
import { useDay } from "../../lib/navigation";
import { TodoDialog } from "../todo/todo-dialog";
import { EventEditor, ScopeSheet } from "./event-sheets";
import { MonthView } from "./month-view";
import { TimeView } from "./time-view";
import { useGridGestures } from "./use-grid-gestures";

export function CalendarScreen() {
  return (
    <Loaded label="your calendar" query={useEvents()}>
      {(events) => <Calendar events={events} />}
    </Loaded>
  );
}

/** Fills the screen, and only the grid scrolls. */
function Calendar({ events }: { events: CalendarEvent[] }) {
  const now = useNow();
  const [savedView, saveView] = useDisplayPreference("calendar-view", "day");
  const view = savedView as CalendarView;
  const [day, setDay] = useDay({ ahead: true });
  const todos = useTodos();
  const editing = useCalendarEditing();
  const { active, opened, question } = editing;
  const { surface, dragging } = useGridGestures({
    disabled: editing.busy,
    onPreview: editing.preview,
    onDrop: editing.drop,
  });

  const { days, title, showsToday, settle, step } = calendarPage(view, day);
  const grid = {
    days,
    items: occurrencesBetween(
      events,
      todos.data ?? [],
      days[0]!,
      days.at(-1)!,
      active,
    ),
    active,
    now,
    surface,
    dragging,
    onOpen: editing.open,
    onDay: (day: string) => {
      saveView("day");
      setDay(day);
    },
  };
  const createOn = (day: string) => editing.create(suggestedSpan(day, now));

  return (
    <View style={styles.page}>
      <View style={styles.head}>
        <View style={styles.row}>
          <View style={styles.title}>
            <DateTitle
              size="title"
              value={day}
              unit={view === "month" ? "month" : "day"}
              onPick={(picked) => setDay(settle(picked))}
            >
              {title}
            </DateTitle>
          </View>
          <IconButton
            filled
            label="New event"
            icon={PlusIcon}
            onPress={() => createOn(day)}
          />
        </View>
        <View style={styles.row}>
          <Segmented
            label="View"
            width={198}
            value={view}
            onChange={saveView}
            options={calendarViews}
          />
          <DateSteps
            unit={view}
            atToday={showsToday}
            onToday={() => setDay(todayKey())}
            onStep={(direction) => setDay(step(direction))}
          />
        </View>
        {editing.dragErrors.map((error) => (
          <Problem key={error}>{error}</Problem>
        ))}
        {todos.isError && !todos.data && (
          <View style={styles.row}>
            <Problem>Couldn’t load your todos.</Problem>
            <Button
              size="small"
              variant="secondary"
              label="Try again"
              onPress={() => void todos.refetch()}
            />
          </View>
        )}
        {view === "day" && <DayLinks day={day} from="/calendar" />}
      </View>
      {view === "month" ? (
        <MonthView {...grid} month={day.slice(0, 7)} onCreate={createOn} />
      ) : (
        <TimeView {...grid} onCreate={editing.create} />
      )}
      {editing.todo && (
        <TodoDialog
          key={editing.todo.id}
          todo={editing.todo}
          onClose={editing.closeTodo}
        />
      )}
      {opened && active && (
        <EventEditor
          initial={opened.content}
          draft={active.content}
          isNew={active.key === newKey}
          pending={editing.pending}
          error={question ? null : editing.error}
          onChange={editing.change}
          onSave={editing.submit}
          onDelete={editing.remove}
          onClose={editing.requestClose}
        />
      )}
      {question?.kind === "scope" && (
        <ScopeSheet
          title={
            question.next ? "Change repeating event" : "Delete repeating event"
          }
          scopes={question.scopes}
          pending={editing.pending}
          error={editing.error}
          onChoose={editing.answer}
          onClose={editing.dismiss}
        />
      )}
      {question?.kind === "discard" && (
        <Confirm
          title="Discard changes?"
          description="Your changes to this event haven’t been saved."
          confirmLabel="Discard"
          onClose={editing.dismiss}
          onConfirm={() => editing.answer()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, gap: 8 },
  head: { gap: 8, paddingTop: 8, paddingHorizontal: gutter },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  title: { flex: 1, alignItems: "flex-start" },
});
