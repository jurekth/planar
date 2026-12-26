import { todoUrgencies, type TodoUrgency } from "@newfront/domain";
import { UrgencyIcon } from "@newfront/ui/components/icons";
import { Select } from "@newfront/ui/components/select";
import { urgencyChoice } from "@newfront/data/todo-form";

export function UrgencyMark({ urgency }: { urgency: TodoUrgency }) {
  return (
    <UrgencyIcon
      size={14}
      className="todo-urgency"
      data-urgency={urgency}
      bars={todoUrgencies.length - todoUrgencies.indexOf(urgency)}
    />
  );
}
export function UrgencySelect({
  urgency,
  onChange,
}: {
  urgency: TodoUrgency | null;
  onChange: (urgency: TodoUrgency | null) => void;
}) {
  const { value, options, chosen } = urgencyChoice(urgency);
  return (
    <Select
      aria-label="Urgency"
      variant="pill"
      icon={urgency ? <UrgencyMark urgency={urgency} /> : <UrgencyIcon />}
      value={value}
      options={options}
      onValueChange={(value) => onChange(chosen(value))}
    />
  );
}
