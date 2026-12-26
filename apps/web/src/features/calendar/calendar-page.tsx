import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { EventSpan } from "@newfront/domain";
import { ConfirmDialog } from "@newfront/ui/components/alert-dialog";
import { Button } from "@newfront/ui/components/button";
import { PlusIcon } from "@newfront/ui/components/icons";
import { Popover } from "@newfront/ui/components/primitives";
import { Segmented } from "@newfront/ui/components/segmented";
import { Skeleton } from "@newfront/ui/components/skeleton";
import {
  calendarPage,
  calendarViews,
  suggestedSpan,
  useCalendarEditing,
  type CalendarView,
} from "@newfront/data/calendar";
import { todayKey } from "@newfront/data/days";
import { useDisplayPreference } from "@newfront/data/display-preference";
import {
  newKey,
  occurrencesBetween,
  useEvents,
  type Occurrence,
} from "@newfront/data/events";
import { useNow } from "@newfront/data/now";
import { useTodos } from "@newfront/data/todos";
import { DateGrid, DateSteps, DateTitle } from "@/components/date-picker";
import { ViewHeader } from "@/components/view-layout";
import { QueryFailure } from "@/components/page-state";
import { DayLinks } from "@/features/day/day-links";
import { useDay } from "@/features/day/use-day";
import { TodoDialog } from "@/features/todo/todo-dialog";
import { EventForm, ScopeDialog } from "./event-editor";
import { MonthView } from "./month-view";
import { TimeView } from "./time-view";
import { useGridGestures } from "./use-grid-gestures";
import "./calendar.css";

export function CalendarPage() {
  const query = useEvents();
  if (query.data) return <Calendar events={query.data} />;
  return (
    <section aria-label="Calendar" className="calendar">
      <ViewHeader title="Calendar" />
      {query.isError ? (
        <QueryFailure
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div
          role="status"
          aria-label="Loading calendar"
          className="calendar-loading"
        >
          <Skeleton />
          <Skeleton />
        </div>
      )}
    </section>
  );
}

function Calendar({
  events,
}: {
  events: NonNullable<ReturnType<typeof useEvents>["data"]>;
}) {
  const now = useNow();
  const [savedView, saveView] = useDisplayPreference(
    "calendar-view",
    // Seven columns are too narrow to read on a phone.
    window.innerWidth < 760 ? "day" : "month",
  );
  const view = savedView as CalendarView;
  const [day, setDay] = useDay({ ahead: true });
  const todos = useTodos();
  const editing = useCalendarEditing();
  const { active, opened, question } = editing;
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const source = useRef<HTMLElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const adder = useRef<HTMLButtonElement>(null);

  const { days, title, showsToday, settle, step } = calendarPage(view, day);
  const items = occurrencesBetween(
    events,
    todos.data ?? [],
    days[0]!,
    days.at(-1)!,
    active,
  );

  function show(next: CalendarView, on = day) {
    saveView(next);
    setDay(on);
  }
  function open(item: Occurrence, element: HTMLElement) {
    source.current = element;
    editing.open(item);
  }
  function create(span: EventSpan) {
    source.current = null;
    editing.create(span);
  }

  const surface = useGridGestures({
    disabled: editing.busy,
    onOpen: open,
    onPreview: editing.preview,
    onDrop: (item) => {
      source.current = null;
      editing.drop(item);
    },
  });

  // The panel stays beside where the event was, however its times change.
  const openedKey = opened?.key;
  useLayoutEffect(() => {
    if (!openedKey) return setAnchor(null);
    const element = source.current?.isConnected
      ? source.current
      : grid.current!.querySelector<HTMLElement>(
          `[data-occurrence="${openedKey}"]`,
        );
    element?.scrollIntoView({ block: "nearest" });
    setAnchor((element ?? grid.current!).getBoundingClientRect());
  }, [openedKey]);

  const shortcut = useRef<(key: string) => boolean>(null);
  useEffect(() => {
    shortcut.current = (key) => {
      if (active) return false;
      if (key === "n") create(suggestedSpan(day, now));
      else if (key === "t") setDay(todayKey());
      else if (key === "ArrowLeft") setDay(step(-1));
      else if (key === "ArrowRight") setDay(step(1));
      else {
        const next = calendarViews.find(({ value }) => value[0] === key);
        if (!next) return false;
        show(next.value);
      }
      return true;
    };
  });
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        (event.target as Element).closest(
          "input, textarea, [role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox'], [role='separator']",
        )
      )
        return;
      if (shortcut.current?.(event.key)) event.preventDefault();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);

  return (
    <section aria-label="Calendar" className="calendar">
      <div className="calendar-body">
        <header className="page-head">
          <h1>
            <DateTitle
              value={day}
              unit={view === "month" ? "month" : "day"}
              onPick={(picked) => setDay(settle(picked))}
            >
              {title}
            </DateTitle>
          </h1>
          <div className="page-tools">
            <DateSteps
              unit={view}
              atToday={showsToday}
              onToday={() => setDay(todayKey())}
              onStep={(direction) => setDay(step(direction))}
            />
            <Segmented
              aria-label="View"
              value={view}
              onValueChange={(next) => show(next)}
              options={calendarViews}
            />
            <Button
              ref={adder}
              className="calendar-new"
              aria-label="New event"
              onClick={() => create(suggestedSpan(day, now))}
            >
              <PlusIcon />
              <span>New event</span>
            </Button>
          </div>
        </header>
        {editing.dragErrors.map((error) => (
          <p key={error} role="alert" className="tracker-error">
            {error}
          </p>
        ))}
        {todos.isError && !todos.data && (
          <p role="alert" className="tracker-error">
            Couldn’t load your todos.{" "}
            <Button
              size="xs"
              variant="secondary"
              onClick={() => void todos.refetch()}
            >
              Try again
            </Button>
          </p>
        )}
        <div className="calendar-main">
          <div ref={grid} className="calendar-grid">
            {view === "month" ? (
              <MonthView
                days={days}
                month={day.slice(0, 7)}
                items={items}
                active={active}
                now={now}
                surface={surface}
                onDay={(day) => show("day", day)}
                onOpen={open}
                onCreate={(day) => create(suggestedSpan(day, now))}
                onCheck={editing.checkTodo}
              />
            ) : (
              <TimeView
                days={days}
                items={items}
                active={active}
                now={now}
                surface={surface}
                onDay={(day) => show("day", day)}
                onCreate={create}
                onCheck={editing.checkTodo}
              />
            )}
          </div>
          {view === "day" && (
            <aside className="calendar-side" aria-label="Day">
              <DateGrid value={day} onPick={setDay} />
              <DayLinks day={day} from="/calendar" />
            </aside>
          )}
        </div>
      </div>
      {editing.todo && (
        <TodoDialog
          key={editing.todo.id}
          todo={editing.todo}
          onClose={editing.closeTodo}
        />
      )}
      {opened && active && anchor && (
        <Popover.Root
          modal
          open={!question}
          onOpenChange={(open) => {
            if (!open) editing.requestClose();
          }}
        >
          <Popover.Portal>
            <Popover.Positioner
              anchor={{ getBoundingClientRect: () => anchor }}
              side="right"
              align="start"
              sideOffset={8}
              collisionPadding={12}
            >
              <Popover.Popup
                className="event-popover"
                finalFocus={() =>
                  source.current?.isConnected ? source.current : adder.current
                }
              >
                <EventForm
                  initial={opened.content}
                  draft={active.content}
                  isNew={active.key === newKey}
                  pending={editing.pending}
                  error={editing.error}
                  onChange={editing.change}
                  onSave={editing.submit}
                  onDelete={editing.remove}
                />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
      {question?.kind === "scope" && (
        <ScopeDialog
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
        <ConfirmDialog
          title="Discard changes?"
          description="Your changes to this event haven’t been saved."
          confirmLabel="Discard"
          onClose={editing.dismiss}
          onConfirm={() => editing.answer()}
        />
      )}
    </section>
  );
}
