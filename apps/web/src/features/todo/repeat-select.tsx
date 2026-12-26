import { RepeatIcon } from "@newfront/ui/components/icons";
import { Select } from "@newfront/ui/components/select";
import { repeatChoice, type Schedule } from "@newfront/data/todo-form";

export function RepeatSelect({
  due,
  repeat,
  onChange,
}: Schedule & { onChange: (schedule: Schedule) => void }) {
  const { value, options, chosen } = repeatChoice({ due, repeat });
  return (
    <Select
      aria-label="Repeat"
      variant="pill"
      icon={<RepeatIcon />}
      value={value}
      options={options}
      onValueChange={(value) => onChange(chosen(value))}
    />
  );
}
