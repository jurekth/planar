import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { ClockIcon } from "@newfront/ui/components/icons";
import { Popover } from "@newfront/ui/components/primitives";
import { Segmented } from "@newfront/ui/components/segmented";
import {
  clockParts,
  pointedAt,
  turnOf,
  type ClockPart,
} from "@newfront/data/clock-face";
import { clock } from "@newfront/data/vitals";
import { minutesPerDay } from "@newfront/domain";
import "./time-picker.css";

/** A clock face whose hand follows the pointer. Typing does the same, so it is hidden from assistive technology. */
function Face({
  part,
  value,
  onChange,
  onDone,
}: {
  part: ClockPart;
  value: number;
  onChange: (value: number) => void;
  /** The pointer let go. */
  onDone: (touch: boolean) => void;
}) {
  const { count, every, of, text } = clockParts[part];
  const current = of(value);
  const pressed = useRef<{ x: number; y: number; dragged: boolean }>(null);
  const [dragging, setDragging] = useState(false);
  // The hand takes the short way round instead of unwinding past twelve.
  const angle = (current / count) * 360;
  const [turn, setTurn] = useState(angle);
  const nearest = turn + ((((angle - turn) % 360) + 540) % 360) - 180;
  if (Math.abs(nearest - turn) > 0.001) setTurn(nearest);

  function point(event: PointerEvent<HTMLDivElement>, step: number) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    const next = pointedAt(part, value, turnOf(x, y), step);
    if (next !== value) onChange(next);
  }
  return (
    <div
      className="clock-face"
      aria-hidden="true"
      data-dragging={dragging || undefined}
      onPointerDown={(event) => {
        if (event.button) return;
        // Focus stays on the time above.
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        pressed.current = {
          x: event.clientX,
          y: event.clientY,
          dragged: false,
        };
        // A tap means the number nearest to it, and a drag any minute.
        point(event, every);
      }}
      onPointerMove={(event) => {
        const from = pressed.current;
        if (!from) return;
        if (
          !from.dragged &&
          Math.hypot(event.clientX - from.x, event.clientY - from.y) < 6
        )
          return;
        from.dragged = true;
        setDragging(true);
        point(event, 1);
      }}
      onPointerUp={(event) => {
        if (!pressed.current) return;
        pressed.current = null;
        setDragging(false);
        onDone(event.pointerType === "touch");
      }}
      onPointerCancel={() => {
        pressed.current = null;
        setDragging(false);
      }}
    >
      <div key={part} className="clock-numbers">
        {Array.from({ length: 12 }, (_, i) => (
          <span
            key={i}
            data-covered={i === Math.round(current / every) % 12 || undefined}
            style={{ "--angle": `${i * 30}deg` } as CSSProperties}
          >
            {text(i * every)}
          </span>
        ))}
      </div>
      <div className="clock-hand" style={{ rotate: `${nearest}deg` }}>
        <span style={{ rotate: `${-nearest}deg` }}>{text(current)}</span>
      </div>
    </div>
  );
}

/** A field that holds a time of day, in minutes since midnight. */
export function TimePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  /** Told of every change while the clock is open, and of the first time again on Escape. */
  onChange: (minute: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [part, setPart] = useState<ClockPart>("hour");
  /** The digits being typed, until the field is left. */
  const [typed, setTyped] = useState<string>();
  const before = useRef(value);
  const hour = useRef<HTMLInputElement>(null);
  const minute = useRef<HTMLInputElement>(null);
  const inputs = { hour, minute };
  const afternoon = value >= minutesPerDay / 2;

  function show(next: ClockPart) {
    setTyped(undefined);
    setPart(next);
  }
  function type(text: string) {
    const digits = text.replace(/\D/g, "").slice(-2);
    const number = Number(digits);
    setTyped(digits);
    if (!digits || number >= (part === "hour" ? 24 : 60)) return;
    if (part === "minute")
      return onChange(clockParts.minute.set(value, number));
    // 13 to 23 and 00 say which half of the day they are in.
    const exact = number > 12 || digits === "00";
    onChange(
      (exact ? number : (number % 12) + (afternoon ? 12 : 0)) * 60 +
        (value % 60),
    );
    // No hour goes on after these.
    if (digits.length === 2 || number > 2) minute.current?.focus();
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const act = {
      ArrowUp: () => onChange(clockParts[part].move(value, 1)),
      ArrowDown: () => onChange(clockParts[part].move(value, -1)),
      a: () => afternoon && onChange(value - minutesPerDay / 2),
      p: () => afternoon || onChange(value + minutesPerDay / 2),
      ":": () => minute.current?.focus(),
      Enter: () => setOpen(false),
    }[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (!act) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key.startsWith("Arrow")) setTyped(undefined);
    act();
  }
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next, { reason }) => {
        if (next) {
          before.current = value;
          show("hour");
        } else if (reason === "escape-key" && value !== before.current)
          onChange(before.current);
        setOpen(next);
      }}
    >
      <Popover.Trigger
        render={
          <button
            type="button"
            className="day-input"
            aria-label={`${label}: ${clock(value)}`}
          >
            <ClockIcon size={14} />
            {clock(value)}
          </button>
        }
      />
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={6} collisionPadding={12}>
          {/* Opened by touch, it takes focus itself and keeps the keyboard away. */}
          <Popover.Popup className="time-popup">
            <Popover.Title className="sr-only">{label}</Popover.Title>
            <header>
              <div className="time-figure">
                {(["hour", "minute"] as const).map((name) => {
                  const { label, of, text } = clockParts[name];
                  return (
                    <input
                      key={name}
                      ref={inputs[name]}
                      aria-label={label}
                      inputMode="numeric"
                      autoComplete="off"
                      data-shown={name === part || undefined}
                      value={
                        (name === part ? typed : undefined) ?? text(of(value))
                      }
                      onFocus={(event) => {
                        show(name);
                        event.target.select();
                      }}
                      onBlur={() => setTyped(undefined)}
                      onChange={(event) => type(event.target.value)}
                      onKeyDown={onKeyDown}
                    />
                  );
                })}
              </div>
              <Segmented
                aria-label="Half of the day"
                value={afternoon ? "PM" : "AM"}
                onValueChange={(half) =>
                  onChange(
                    (value % (minutesPerDay / 2)) +
                      (half === "PM" ? minutesPerDay / 2 : 0),
                  )
                }
                options={[
                  { value: "AM", label: "AM" },
                  { value: "PM", label: "PM" },
                ]}
              />
            </header>
            <Face
              part={part}
              value={value}
              onChange={(next) => {
                setTyped(undefined);
                onChange(next);
              }}
              onDone={(touch) => {
                if (part === "minute") setOpen(false);
                else if (touch) show("minute");
                else minute.current?.focus();
              }}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
