import { clockParts, pointedAt, turnOf } from "@newfront/data/clock-face";
import type { ClockPart } from "@newfront/data/clock-face";
import {
  datePages,
  dayFormats,
  outside,
  type DateRange,
  type Unit,
} from "@newfront/data/date-grids";
import { dayDate, dayTitle, offsetDay, todayKey } from "@newfront/data/days";
import { clock } from "@newfront/data/vitals";
import { itemColors, minutesPerDay, type ItemColor } from "@newfront/domain";
import {
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  CloseIcon,
} from "@newfront/ui/components/icons";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { faded, useTheme } from "../lib/theme";
import { Button, IconButton, Segmented } from "./controls";
import { Icon, type IconSource } from "./icon";
import { PageHead } from "./screen";
import { Scrub } from "./scrub";
import { ChoiceSheet, Sheet, type Option } from "./sheet";
import { Heading, Text } from "./text";

/** The look every field shares that opens something to pick from. */
export function PickerField({
  label,
  value,
  icon,
  color,
  placeholder = false,
  small = false,
  disabled = false,
  onPress,
}: {
  label: string;
  value: string;
  icon?: IconSource;
  /** Of the icon, or of a dot where there is no icon. */
  color?: string;
  /** The value only stands in for one. */
  placeholder?: boolean;
  /** As high as a small button. */
  small?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.field,
        small && styles.smallField,
        { backgroundColor: pressed ? theme.pressed : theme.control },
        disabled && styles.disabled,
      ]}
    >
      {icon && <Icon of={icon} size={17} color={color ?? theme.muted} />}
      {!icon && color && (
        <View style={[styles.swatch, { backgroundColor: color }]} />
      )}
      <Text
        numberOfLines={1}
        size={small ? "mini" : "small"}
        weight="medium"
        tone={placeholder ? "muted" : "foreground"}
        style={styles.shrink}
      >
        {value}
      </Text>
    </Pressable>
  );
}

/** A field that holds one choice out of a list. */
export function Select<Value extends string>({
  label,
  options,
  value,
  onChange,
  placeholder = "Select…",
  disabled,
}: {
  label: string;
  options: readonly Option<Value>[];
  value: Value | undefined;
  onChange: (value: Value) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((option) => option.value === value);
  return (
    <>
      <PickerField
        label={label}
        value={chosen?.label ?? placeholder}
        placeholder={!chosen}
        icon={chosen?.icon}
        color={chosen?.color}
        disabled={disabled}
        onPress={() => setOpen(true)}
      />
      {open && (
        <ChoiceSheet
          title={label}
          options={options}
          value={value}
          onChoose={onChange}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

const weekdays = ["M", "T", "W", "T", "F", "S", "S"];
/** A calendar. Its title leads to months and years. */
export function DateSheet({
  title = "Choose date",
  value,
  onPick,
  onClose,
  unit = "day",
  startWith = unit,
  ...range
}: DateRange & {
  title?: string;
  value: string | null;
  /** Gets the day, or the first available day of a month. */
  onPick: (day: string) => void;
  onClose: () => void;
  /** What is picked. */
  unit?: "day" | "month";
  /** The grid shown first while there is no day. */
  startWith?: Unit;
}) {
  const theme = useTheme();
  const { clamp, today, page } = datePages(range);
  const [shown, setShown] = useState<Unit>(value ? unit : startWith);
  const [at, setAt] = useState(clamp(value ?? today));
  const { grid, same, canTurn } = page(shown, at);
  const width = `${100 / grid.columns}%` as const;
  return (
    <Sheet
      title={title}
      onClose={onClose}
      aside={
        shown === "day" &&
        at.slice(0, 7) !== today.slice(0, 7) &&
        today === clamp(today) && (
          <Button
            size="small"
            variant="secondary"
            label="Today"
            onPress={() => setAt(today)}
          />
        )
      }
    >
      <View style={styles.dateHead}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={grid.wider ? `Choose a ${grid.wider}` : undefined}
          disabled={!grid.wider}
          hitSlop={8}
          onPress={() => grid.wider && setShown(grid.wider)}
          style={styles.dateTitle}
        >
          <Text size="body" weight="semibold">
            {grid.title(at)}
          </Text>
          {grid.wider && (
            <Icon of={ChevronDownIcon} size={16} color={theme.muted} />
          )}
        </Pressable>
        {/* A year that isn't known has none beside it. */}
        {!(range.yearless && shown === "month") && (
          <View style={styles.row}>
            <IconButton
              label={`Previous ${grid.page}`}
              icon={ChevronLeftIcon}
              disabled={!canTurn(-1)}
              onPress={() => setAt(clamp(grid.turn(at, -1)))}
            />
            <IconButton
              label={`Next ${grid.page}`}
              icon={ChevronRightIcon}
              disabled={!canTurn(1)}
              onPress={() => setAt(clamp(grid.turn(at, 1)))}
            />
          </View>
        )}
      </View>
      <View style={styles.grid}>
        {shown === "day" &&
          !range.yearless &&
          weekdays.map((name, i) => (
            <View key={i} style={[styles.weekday, { width }]}>
              <Text size="micro" tone="muted">
                {name}
              </Text>
            </View>
          ))}
        {grid.cells(at).map((day) => {
          const chosen = !!value && same(day, value);
          const now = same(day, today);
          const off = !same(day, clamp(day));
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={grid.name(day)}
              accessibilityState={{ selected: chosen, disabled: off }}
              disabled={off}
              onPress={() => {
                const picked = clamp(day);
                if (shown === unit) {
                  onPick(picked);
                  onClose();
                  return;
                }
                setAt(picked);
                setShown(shown === "year" ? "month" : "day");
              }}
              style={[styles.cell, { width }]}
            >
              {({ pressed }) => (
                <View
                  style={[
                    shown === "day" ? styles.day : styles.wide,
                    pressed && { backgroundColor: theme.pressed },
                    now && !chosen && { backgroundColor: theme.control },
                    chosen && { backgroundColor: theme.primary },
                  ]}
                >
                  <Text
                    weight={now || chosen ? "semibold" : "normal"}
                    color={
                      chosen
                        ? theme.onPrimary
                        : off || (shown === "day" && outside(day, at))
                          ? faded(theme.muted, off ? 0.4 : 0.7)
                          : theme.foreground
                    }
                  >
                    {grid.label(day)}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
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
  startWith,
  ...range
}: DateRange & {
  label: string;
  value: string | null;
  onChange: (day: string) => void;
  onClear?: () => void;
  placeholder?: string;
  disabled?: boolean;
  startWith?: Unit;
}) {
  const [open, setOpen] = useState(false);
  const [, short] = dayFormats(range.yearless);
  return (
    <View style={styles.row}>
      <PickerField
        label={label}
        icon={CalendarIcon}
        value={value ? short.format(dayDate(value)) : placeholder}
        placeholder={!value}
        disabled={disabled}
        onPress={() => setOpen(true)}
      />
      {value && onClear && (
        <IconButton
          label={`Remove ${label.toLowerCase()}`}
          icon={CloseIcon}
          size={16}
          disabled={disabled}
          onPress={onClear}
        />
      )}
      {open && (
        <DateSheet
          {...range}
          title={label}
          value={value}
          startWith={startWith}
          onPick={onChange}
          onClose={() => setOpen(false)}
        />
      )}
    </View>
  );
}

/** The date a screen is on, as a heading that opens the calendar. */
export function DateTitle({
  children,
  size = "headline",
  ...picker
}: Omit<Parameters<typeof DateSheet>[0], "onClose"> & {
  children: string;
  size?: "headline" | "title" | "section";
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Opens the calendar"
        hitSlop={8}
        onPress={() => setOpen(true)}
        style={styles.dateTitle}
      >
        <Heading size={size} numberOfLines={1} style={styles.shrink}>
          {children}
        </Heading>
        <Icon of={ChevronDownIcon} size={18} color={theme.muted} />
      </Pressable>
      {open && <DateSheet {...picker} onClose={() => setOpen(false)} />}
    </>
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
    <View style={styles.row}>
      {!atToday && (
        <Button
          size="small"
          variant="secondary"
          label="Today"
          onPress={onToday}
        />
      )}
      <IconButton
        label={`Previous ${unit}`}
        icon={ChevronLeftIcon}
        disabled={atStart}
        onPress={() => onStep(-1)}
      />
      <IconButton
        label={`Next ${unit}`}
        icon={ChevronRightIcon}
        disabled={atEnd}
        onPress={() => onStep(1)}
      />
    </View>
  );
}
/** The page head of a screen that is on one day, up to today. */
export function DayHead({
  day,
  through = day,
  onChange,
  children,
}: {
  /** The day named, which is earlier than `through` where that has no data. */
  day: string;
  /** The day asked for. */
  through?: string;
  onChange: (day: string) => void;
  children?: ReactNode;
}) {
  const today = todayKey();
  return (
    <PageHead
      title={
        <DateTitle max={today} value={day} onPick={onChange}>
          {dayTitle(day)}
        </DateTitle>
      }
    >
      <DateSteps
        unit="day"
        atToday={through === today}
        atEnd={through >= today}
        onToday={() => onChange(today)}
        // Back from the day named, so that every step changes it.
        onStep={(by) => onChange(offsetDay(by < 0 ? day : through, by))}
      />
      {children}
    </PageHead>
  );
}
export function PeriodPicker({
  periods,
  value,
  onChange,
}: {
  periods: readonly number[];
  value: number;
  onChange: (days: number) => void;
}) {
  return (
    <Segmented
      label="Date range"
      value={String(value)}
      onChange={(days) => onChange(Number(days))}
      options={periods.map((days) => ({
        value: String(days),
        name: `Last ${days} days`,
        label: `${days}d`,
      }))}
    />
  );
}

const face = 256;
const half = minutesPerDay / 2;
/** A field that holds a time of day, in minutes, set on a clock face. */
export function TimePicker({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (minute: number) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PickerField
        label={label}
        icon={ClockIcon}
        value={clock(value)}
        disabled={disabled}
        onPress={() => setOpen(true)}
      />
      {open && (
        <TimeSheet
          label={label}
          value={value}
          onChange={onChange}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
function TimeSheet({
  label,
  value: saved,
  onChange,
  onClose,
}: {
  label: string;
  value: number;
  onChange: (minute: number) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [value, setValue] = useState(saved);
  const [part, setPart] = useState<ClockPart>("hour");
  const { count, every, of, text, move } = clockParts[part];
  const current = of(value);
  const place = (turn: number, radius: number) => ({
    left: face / 2 + Math.sin(turn * 2 * Math.PI) * radius,
    top: face / 2 - Math.cos(turn * 2 * Math.PI) * radius,
  });
  const reach = face / 2 - 28;
  return (
    <Sheet
      title={label}
      onClose={onClose}
      footer={
        <Button
          label="Done"
          onPress={() => {
            if (value !== saved) onChange(value);
            onClose();
          }}
        />
      }
    >
      <View style={styles.time}>
        <View style={styles.row}>
          {(["hour", "minute"] as const).map((name) => {
            const shown = name === part;
            const { label, of, text } = clockParts[name];
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${text(of(value))}`}
                accessibilityState={{ selected: shown }}
                onPress={() => setPart(name)}
                style={[
                  styles.timePart,
                  {
                    backgroundColor: shown ? theme.primary : theme.control,
                  },
                ]}
              >
                <Text
                  size="hero"
                  weight="semibold"
                  color={shown ? theme.onPrimary : theme.foreground}
                >
                  {text(of(value))}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Segmented
          label="Half of the day"
          width={120}
          value={value >= half ? "PM" : "AM"}
          onChange={(next) =>
            setValue((value % half) + (next === "PM" ? half : 0))
          }
          options={[
            { value: "AM", label: "AM" },
            { value: "PM", label: "PM" },
          ]}
        />
      </View>
      <Scrub
        every
        label={clockParts[part].label}
        reading={text(current)}
        onStep={(by) => setValue(move(value, by))}
        onScrub={({ x, y }, dragged) =>
          // A tap means the number nearest to it, and a drag any minute.
          setValue(
            pointedAt(
              part,
              value,
              turnOf(x - 0.5, y - 0.5),
              dragged ? 1 : every,
            ),
          )
        }
        onEnd={() => setPart("minute")}
        style={[styles.face, { backgroundColor: theme.control }]}
      >
        <View
          style={[
            styles.hand,
            {
              height: reach,
              top: face / 2 - reach,
              backgroundColor: theme.primary,
              transform: [{ rotate: `${(current / count) * 360}deg` }],
              transformOrigin: "bottom",
            },
          ]}
        />
        <View
          style={[
            styles.tip,
            place(current / count, reach),
            { backgroundColor: theme.primary },
          ]}
        />
        {Array.from({ length: 12 }, (_, i) => (
          <View key={i} style={[styles.number, place(i / 12, reach)]}>
            <Text
              weight="medium"
              color={
                i === Math.round(current / every) % 12
                  ? theme.onPrimary
                  : theme.foreground
              }
            >
              {text(i * every)}
            </Text>
          </View>
        ))}
      </Scrub>
    </Sheet>
  );
}

/** The colors for an event or a habit, one of which is chosen. */
export function ColorPicker({
  value,
  onChange,
  disabled,
}: {
  value: ItemColor;
  onChange: (color: ItemColor) => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <View accessibilityLabel="Color" style={styles.colors}>
      {itemColors.map((color) => (
        <Pressable
          key={color}
          accessibilityRole="radio"
          accessibilityLabel={color[0]!.toUpperCase() + color.slice(1)}
          accessibilityState={{ checked: color === value, disabled }}
          disabled={disabled}
          hitSlop={4}
          onPress={() => onChange(color)}
          style={[styles.color, { backgroundColor: theme.hues[color] }]}
        >
          {color === value && (
            <Icon of={CheckIcon} size={16} color={theme.background} />
          )}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 4 },
  field: {
    alignSelf: "flex-start",
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 13,
  },
  smallField: { minHeight: 34, paddingHorizontal: 12, borderRadius: 12 },
  disabled: { opacity: 0.45 },
  swatch: { width: 12, height: 12, borderRadius: 6 },
  dateHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 40,
  },
  dateTitle: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  weekday: { alignItems: "center", paddingBottom: 4 },
  cell: { alignItems: "center", paddingVertical: 2 },
  day: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  wide: {
    alignSelf: "stretch",
    height: 48,
    marginHorizontal: 4,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  time: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  timePart: {
    minWidth: 84,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignItems: "center",
  },
  face: {
    alignSelf: "center",
    width: face,
    height: face,
    borderRadius: face / 2,
  },
  hand: { position: "absolute", left: face / 2 - 1, width: 2 },
  tip: {
    position: "absolute",
    width: 40,
    height: 40,
    marginLeft: -20,
    marginTop: -20,
    borderRadius: 20,
  },
  number: {
    position: "absolute",
    width: 40,
    height: 40,
    marginLeft: -20,
    marginTop: -20,
    alignItems: "center",
    justifyContent: "center",
  },
  colors: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  color: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
});
