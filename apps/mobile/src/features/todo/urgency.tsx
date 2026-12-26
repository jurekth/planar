import { urgencyChoice } from "@newfront/data/todo-form";
import { todoUrgencies, type TodoUrgency } from "@newfront/domain";
import { UrgencyIcon } from "@newfront/ui/components/icons";
import type { IconSource } from "../../components/icon";
import { Select } from "../../components/pickers";
import { useTheme } from "../../lib/theme";

const marks = Object.fromEntries(
  todoUrgencies.map((urgency, i): [string, IconSource] => [
    urgency,
    ({ size }) => UrgencyIcon({ size, bars: todoUrgencies.length - i }),
  ]),
) as Record<TodoUrgency, IconSource>;

/** How urgent something looks. */
export function useUrgencyLook() {
  const { danger, muted, series } = useTheme();
  const colors = { high: danger, medium: series.outsideRange, low: muted };
  return (urgency: TodoUrgency) => ({
    icon: marks[urgency],
    color: colors[urgency],
  });
}

export function UrgencySelect({
  urgency,
  onChange,
}: {
  urgency: TodoUrgency | null;
  onChange: (urgency: TodoUrgency | null) => void;
}) {
  const { muted } = useTheme();
  const look = useUrgencyLook();
  const { value, options, chosen } = urgencyChoice(urgency);
  return (
    <Select
      label="Urgency"
      value={value}
      options={options.map(({ urgency, ...option }) => ({
        ...option,
        ...(urgency ? look(urgency) : { icon: UrgencyIcon, color: muted }),
      }))}
      onChange={(value) => onChange(chosen(value))}
    />
  );
}
