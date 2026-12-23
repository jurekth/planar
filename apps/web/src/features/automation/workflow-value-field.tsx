import { Input } from "@newfront/ui/components/input";
import { Select } from "@newfront/ui/components/select";
import { Button } from "@newfront/ui/components/button";
import {
  MAX_WORKFLOW_LIST_ITEMS,
  type WorkflowValue,
  type WorkflowValueType,
  type WorkflowResourceKind,
} from "@newfront/domain";
import { Field } from "./fields";

export type WorkflowResources = Record<
  WorkflowResourceKind,
  { value: string; label: string }[]
>;
export function emptyWorkflowValue(type: WorkflowValueType): WorkflowValue {
  if (type === "string") return "";
  if (type === "number") return 0;
  if (type === "boolean") return false;
  if (typeof type === "string") return { kind: type, id: "" };
  if (type.kind === "array") return [];
  return Object.fromEntries(
    type.fields.map((field) => [field.name, emptyWorkflowValue(field.type)]),
  );
}
/** Values remain JSON-shaped; entity pickers submit scoped identities rather
 * than editable snapshots of workspace objects. */
export function WorkflowValueField({
  type,
  value,
  onChange,
  label,
  resources,
  disabled = false,
}: {
  type: WorkflowValueType;
  value: WorkflowValue;
  onChange: (value: WorkflowValue) => void;
  label: string;
  resources: WorkflowResources;
  disabled?: boolean;
}) {
  if (type === "boolean")
    return (
      <Select
        aria-label={label}
        disabled={disabled}
        value={String(value === true)}
        options={[
          { value: "false", label: "False" },
          { value: "true", label: "True" },
        ]}
        onValueChange={(v) => onChange(v === "true")}
      />
    );
  if (type === "string" || type === "number")
    return (
      <Input
        aria-label={label}
        disabled={disabled}
        type={type === "number" ? "number" : "text"}
        value={
          typeof value === "string" || typeof value === "number" ? value : ""
        }
        maxLength={type === "string" ? 20000 : undefined}
        onChange={(e) =>
          onChange(type === "number" ? Number(e.target.value) : e.target.value)
        }
      />
    );
  if (typeof type === "string") {
    const id =
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      typeof value.id === "string"
        ? value.id
        : "";
    return (
      <Select
        aria-label={label}
        disabled={disabled}
        value={id}
        options={[{ value: "", label: `Choose ${type}` }, ...resources[type]]}
        onValueChange={(id) => onChange({ kind: type, id })}
      />
    );
  }
  if (type.kind === "object") {
    const record =
      value && typeof value === "object" && !Array.isArray(value) ? value : {};
    return (
      <div className="wf-type-details wf-form">
        {type.fields.map((field) => (
          <Field key={field.name} label={field.name}>
            <WorkflowValueField
              label={`${label} ${field.name}`}
              type={field.type}
              value={record[field.name] ?? emptyWorkflowValue(field.type)}
              onChange={(v) => onChange({ ...record, [field.name]: v })}
              resources={resources}
              disabled={disabled}
            />
          </Field>
        ))}
      </div>
    );
  }
  const items = Array.isArray(value) ? value : [];
  return (
    <div className="wf-form">
      {items.map((item, index) => (
        <div key={index} className="wf-array-item">
          <WorkflowValueField
            label={`${label} ${index + 1}`}
            type={type.items}
            value={item}
            onChange={(v) =>
              onChange(items.map((old, i) => (i === index ? v : old)))
            }
            resources={resources}
            disabled={disabled}
          />
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={disabled}
            aria-label={`Remove ${label} ${index + 1}`}
            onClick={() => onChange(items.filter((_, i) => i !== index))}
          >
            ×
          </Button>
        </div>
      ))}
      <Button
        variant="ghost"
        disabled={disabled || items.length >= MAX_WORKFLOW_LIST_ITEMS}
        onClick={() => onChange([...items, emptyWorkflowValue(type.items)])}
      >
        Add item
      </Button>
    </div>
  );
}
