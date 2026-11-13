import { Field as UiField } from "@newfront/ui/components/primitives";
import { tagDisplayName } from "@/lib/tags";
import type { ReactNode } from "react";
import { Input } from "@newfront/ui/components/input";
import { Select } from "@newfront/ui/components/select";
import { MultiSelect } from "@newfront/ui/components/multi-select";
import {
  emptyIssueFilter,
  IssueStatusSchema,
  UserIdSchema,
  type Configuration,
  type IssueFilter,
  type defaultLimits,
} from "@newfront/domain";
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <UiField.Root>
      <UiField.Label>{label}</UiField.Label>
      {children}
    </UiField.Root>
  );
}
export function NumberField({
  label,
  value,
  onChange,
  min = 1,
  max = 100000,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <Field label={label}>
      <Input
        type="number"
        aria-label={label}
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </Field>
  );
}
export function ResourceSelect({
  label,
  kind,
  items,
  value,
  onChange,
  optional = false,
  disabled = false,
}: {
  label: string;
  kind: Configuration["definition"]["kind"];
  items: Configuration[];
  value: string | null;
  onChange: (id: string) => void;
  optional?: boolean;
  disabled?: boolean;
}) {
  return (
    <Select
      aria-label={label}
      value={value ?? ""}
      onValueChange={onChange}
      disabled={disabled}
      options={[
        { value: "", label: optional ? "None" : "Choose…" },
        ...items
          .filter((i) => i.definition.kind === kind)
          .map((i) => ({
            value: i.id,
            label:
              kind === "tag" ? tagDisplayName(i, items) : i.definition.name,
          })),
      ]}
    />
  );
}
export function ResourceMulti({
  label,
  kind,
  items,
  value,
  onChange,
}: {
  label: string;
  kind: Configuration["definition"]["kind"];
  items: Configuration[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <MultiSelect
      aria-label={label}
      value={value}
      onValueChange={onChange}
      options={items
        .filter((i) => i.definition.kind === kind)
        .map((i) => ({
          value: i.id,
          label: kind === "tag" ? tagDisplayName(i, items) : i.definition.name,
        }))}
    />
  );
}
export function FilterFields({
  value = emptyIssueFilter,
  onChange,
  items,
  members,
}: {
  value?: IssueFilter;
  onChange: (v: IssueFilter) => void;
  items: Configuration[];
  members: { userId: string; name: string }[];
}) {
  return (
    <div className="product-form compact-form">
      {(
        [
          ["allTags", "All tags"],
          ["anyTags", "Any tags"],
          ["withoutTags", "Without tags"],
        ] as const
      ).map(([key, label]) => (
        <Field key={key} label={label}>
          <ResourceMulti
            label={label}
            kind="tag"
            items={items}
            value={value[key]}
            onChange={(ids) => onChange({ ...value, [key]: ids })}
          />
        </Field>
      ))}
      <Field label="Statuses">
        <MultiSelect
          aria-label="Filter statuses"
          value={value.statuses}
          onValueChange={(v) =>
            onChange({
              ...value,
              statuses: v.map((v) => IssueStatusSchema.parse(v)),
            })
          }
          options={IssueStatusSchema.options.map((v) => ({
            value: v,
            label: v[0]!.toUpperCase() + v.slice(1),
          }))}
        />
      </Field>
      <Field label="Assignee">
        <Select
          aria-label="Filter assignee"
          value={value.assigneeId ?? ""}
          onValueChange={(v) =>
            onChange({ ...value, assigneeId: v ? UserIdSchema.parse(v) : null })
          }
          options={[
            { value: "", label: "Anyone" },
            ...members.map((m) => ({ value: m.userId, label: m.name })),
          ]}
        />
      </Field>
    </div>
  );
}
export function LimitFields({
  value,
  onChange,
}: {
  value: typeof defaultLimits;
  onChange: (v: typeof defaultLimits) => void;
}) {
  return (
    <div className="form-grid">
      {(
        [
          ["concurrency", "Concurrency", 100],
          ["budgetUsd", "Budget ($)", 100000],
          ["timeoutSeconds", "Timeout (seconds)", 2592000],
          ["retryAttempts", "Attempts", 10],
        ] as const
      ).map(([key, label, max]) => (
        <NumberField
          key={key}
          label={label}
          value={value[key]}
          max={max}
          onChange={(v) => onChange({ ...value, [key]: v })}
        />
      ))}
    </div>
  );
}
