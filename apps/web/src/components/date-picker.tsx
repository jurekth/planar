import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ElementType,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { Button, IconButton } from "@newfront/ui/components/button";
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
} from "@newfront/ui/components/icons";
import { Popover } from "@newfront/ui/components/primitives";
import { dayDate } from "@newfront/data/days";
import {
  dayFormats,
  datePages,
  outside,
  type DateRange,
  type Unit,
} from "@newfront/data/date-grids";
import "./date-picker.css";

/**
 * A calendar to pick a day or month from. Its title leads to months and years.
 * Inside a popover, `Title` names it.
 */
export function DateGrid({
  value,
  onPick,
  yearless,
  min,
  max,
  unit = "day",
  startWith = unit,
  Title = "h2",
}: DateRange & {
  value: string | null;
  /** Gets the day, or the first available day of a month. */
  onPick: (day: string) => void;
  /** What is picked. */
  unit?: "day" | "month";
  /** The grid shown first while there is no value. */
  startWith?: Unit;
  Title?: ElementType;
}) {
  const { clamp, today, page } = datePages({ yearless, min, max });
  const [shown, setShown] = useState<Unit>(value ? unit : startWith);
  /** The day the keyboard is on, which decides the page shown. */
  const [at, setAt] = useState(clamp(value ?? today));
  // Follows a value that changes elsewhere.
  const [followed, setFollowed] = useState(value);
  if (value !== followed) {
    setFollowed(value);
    if (value) setAt(clamp(value));
  }
  const cells = useRef<HTMLDivElement>(null);
  // Focus follows the keyboard and a change of grid, but not the page buttons.
  const refocus = useRef(false);
  useLayoutEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    cells.current?.querySelector<HTMLElement>("[tabindex='0']")?.focus();
  });
  const { grid, same, canTurn } = page(shown, at);
  function show(next: Unit) {
    refocus.current = true;
    setShown(next);
  }
  function choose(day: string) {
    const picked = clamp(day);
    if (shown === unit) return onPick(picked);
    setAt(picked);
    show(shown === "year" ? "month" : "day");
  }
  function onKeyDown(event: KeyboardEvent) {
    const next = {
      ArrowLeft: () => grid.move(at, -1),
      ArrowRight: () => grid.move(at, 1),
      ArrowUp: () => grid.move(at, -grid.columns),
      ArrowDown: () => grid.move(at, grid.columns),
      PageUp: () => grid.turn(at, -1),
      PageDown: () => grid.turn(at, 1),
    }[event.key];
    if (!next) return;
    event.preventDefault();
    // Screens listen for arrows too.
    event.stopPropagation();
    refocus.current = true;
    setAt(clamp(next()));
  }
  const title = (
    <>
      {grid.title(at)}
      {grid.wider && <ChevronDownIcon size={14} />}
    </>
  );
  return (
    <div className="date-calendar">
      <header>
        <Title>
          {grid.wider ? (
            <button
              type="button"
              aria-label={`${grid.title(at)}, choose a ${grid.wider}`}
              onClick={() => show(grid.wider)}
            >
              {title}
            </button>
          ) : (
            title
          )}
        </Title>
        {/* A year that isn't known has none beside it. */}
        <div className="day-steps" hidden={yearless && shown === "month"}>
          <IconButton
            label={`Previous ${grid.page}`}
            disabled={!canTurn(-1)}
            onClick={() => setAt(clamp(grid.turn(at, -1)))}
          >
            <ChevronLeftIcon />
          </IconButton>
          <IconButton
            label={`Next ${grid.page}`}
            disabled={!canTurn(1)}
            onClick={() => setAt(clamp(grid.turn(at, 1)))}
          >
            <ChevronRightIcon />
          </IconButton>
        </div>
      </header>
      <div
        ref={cells}
        className="date-grid"
        data-unit={shown}
        onKeyDown={onKeyDown}
      >
        {shown === "day" &&
          !yearless &&
          ["M", "T", "W", "T", "F", "S", "S"].map((name, i) => (
            <span key={i} aria-hidden="true">
              {name}
            </span>
          ))}
        {grid.cells(at).map((day) => (
          <button
            key={day}
            type="button"
            tabIndex={same(day, at) ? 0 : -1}
            aria-label={grid.name(day)}
            aria-pressed={!!value && same(day, value)}
            aria-current={same(day, today) ? "date" : undefined}
            data-outside={(shown === "day" && outside(day, at)) || undefined}
            disabled={!same(day, clamp(day))}
            onClick={() => choose(day)}
          >
            {grid.label(day)}
          </button>
        ))}
      </div>
    </div>
  );
}
/** A `DateGrid` that opens from `trigger` and closes once a day is picked. */
export function DatePopover({
  trigger,
  onPick,
  ...grid
}: Omit<ComponentProps<typeof DateGrid>, "Title"> & {
  trigger: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger render={trigger} />
      <Popover.Portal>
        <Popover.Positioner align="start" sideOffset={6} collisionPadding={12}>
          <Popover.Popup
            ref={popup}
            className="date-popup"
            initialFocus={() =>
              popup.current?.querySelector<HTMLElement>(
                ".date-grid [tabindex='0']",
              ) ?? true
            }
          >
            <DateGrid
              {...grid}
              Title={Popover.Title}
              onPick={(day) => {
                onPick(day);
                setOpen(false);
              }}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
/** The date a screen is on, as text that opens the calendar. */
export function DateTitle({
  label,
  children,
  ...picker
}: Omit<ComponentProps<typeof DatePopover>, "trigger"> & {
  /** Says what the date is for where no heading does. */
  label?: string;
  children: string;
}) {
  return (
    <DatePopover
      {...picker}
      trigger={
        <button
          type="button"
          className="date-title"
          aria-label={label && `${label}: ${children}`}
        >
          {children}
          <ChevronDownIcon />
        </button>
      }
    />
  );
}
/** Moves a screen's date back and forth, and returns it to today. */
export function DateSteps({
  unit,
  onStep,
  onToday,
  atToday,
  atStart = false,
  atEnd = false,
}: {
  /** What one step covers, as in "Previous week". */
  unit: string;
  onStep: (direction: 1 | -1) => void;
  onToday: () => void;
  atToday: boolean;
  /** Whether there is nothing further back. */
  atStart?: boolean;
  /** Whether there is nothing further ahead. */
  atEnd?: boolean;
}) {
  return (
    <div className="date-steps">
      {!atToday && (
        <Button variant="secondary" onClick={onToday}>
          Today
        </Button>
      )}
      <div className="day-steps">
        <IconButton
          label={`Previous ${unit}`}
          disabled={atStart}
          onClick={() => onStep(-1)}
        >
          <ChevronLeftIcon />
        </IconButton>
        <IconButton
          label={`Next ${unit}`}
          disabled={atEnd}
          onClick={() => onStep(1)}
        >
          <ChevronRightIcon />
        </IconButton>
      </div>
    </div>
  );
}

/** A field that holds one day, or none where `onClear` is given. */
export function DatePicker({
  label,
  value,
  onChange,
  onClear,
  placeholder = "Choose date",
  disabled,
  autoFocus,
  ...range
}: DateRange & {
  label: string;
  value: string | null;
  onChange: (day: string) => void;
  onClear?: () => void;
  /** Stands in for a day until there is one. */
  placeholder?: ReactNode;
  disabled?: boolean;
  /** Takes a dialog's focus when it opens. */
  autoFocus?: boolean;
  /** The grid shown first while there is no day. */
  startWith?: Unit;
}) {
  const field = useRef<HTMLButtonElement>(null);
  const [long, short] = dayFormats(range.yearless);
  return (
    <div className="date-field">
      <DatePopover
        {...range}
        value={value}
        onPick={onChange}
        trigger={
          <button
            ref={field}
            type="button"
            className="day-input"
            data-autofocus={autoFocus || undefined}
            data-empty={!value || undefined}
            disabled={disabled}
            aria-label={
              value ? `${label}: ${long.format(dayDate(value))}` : label
            }
          >
            <CalendarIcon size={14} />
            {value ? short.format(dayDate(value)) : placeholder}
          </button>
        }
      />
      {value && onClear && (
        <IconButton
          label={`Remove ${label.toLowerCase()}`}
          disabled={disabled}
          onClick={() => {
            onClear();
            // This button goes away with the day.
            field.current?.focus();
          }}
        >
          <CloseIcon size={14} />
        </IconButton>
      )}
    </div>
  );
}
