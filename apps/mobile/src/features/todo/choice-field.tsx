import { useProjects } from "@newfront/data/projects";
import {
  projectChoice,
  repeatChoice,
  type Schedule,
} from "@newfront/data/todo-form";
import type { ProjectPlace } from "@newfront/domain";
import { FolderIcon, RepeatIcon } from "@newfront/ui/components/icons";
import { useState } from "react";
import type { IconSource } from "../../components/icon";
import { PickerField } from "../../components/pickers";
import { ChoiceSheet, type Option } from "../../components/sheet";

/** A field that holds one choice, under an icon that says what it is about. */
export function ChoiceField({
  label,
  icon,
  value,
  options,
  empty = false,
  small,
  onChange,
}: {
  label: string;
  icon: IconSource;
  value: string;
  options: readonly Option[];
  /** What is chosen stands for nothing being set. */
  empty?: boolean;
  small?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PickerField
        label={label}
        icon={icon}
        value={options.find((option) => option.value === value)!.label}
        placeholder={empty}
        small={small}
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

export function RepeatSelect({
  onChange,
  ...schedule
}: Schedule & { onChange: (schedule: Schedule) => void }) {
  const { value, options, chosen } = repeatChoice(schedule);
  return (
    <ChoiceField
      label="Repeat"
      icon={RepeatIcon}
      value={value}
      options={options}
      empty={!schedule.repeat}
      onChange={(value) => onChange(chosen(value))}
    />
  );
}

/** Picks a project, or one of its milestones. Hidden until there is a project. */
export function ProjectSelect({
  place,
  onChange,
}: {
  place: ProjectPlace | null;
  onChange: (place: ProjectPlace | null) => void;
}) {
  const projects = useProjects().data ?? [];
  if (!projects.length) return null;
  const { value, options, chosen } = projectChoice(place, projects);
  return (
    <ChoiceField
      label="Project"
      icon={FolderIcon}
      value={value}
      options={options}
      empty={value === options[0]!.value}
      onChange={(value) => onChange(chosen(value))}
    />
  );
}
