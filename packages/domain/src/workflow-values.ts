import { z } from "zod";

export const WorkflowResourceKindSchema = z.enum([
  "issue",
  "project",
  "repository",
  "agent",
]);
export type WorkflowResourceKind = z.infer<typeof WorkflowResourceKindSchema>;
export type WorkflowValueType =
  | "string"
  | "number"
  | "boolean"
  | WorkflowResourceKind
  | { kind: "object"; fields: WorkflowField[] }
  | { kind: "array"; items: WorkflowValueType };
export type WorkflowField = { name: string; type: WorkflowValueType };
export const WorkflowFieldNameSchema = z
  .string()
  .regex(/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/);
export const WorkflowValueTypeSchema: z.ZodType<WorkflowValueType> = z.lazy(
  () =>
    z.union([
      z.enum([
        "string",
        "number",
        "boolean",
        ...WorkflowResourceKindSchema.options,
      ]),
      z
        .object({
          kind: z.literal("object"),
          fields: z
            .array(WorkflowFieldSchema)
            .max(50)
            .refine(
              (fields) =>
                new Set(fields.map((f) => f.name)).size === fields.length,
              "Field names must be unique",
            ),
        })
        .strict(),
      z
        .object({ kind: z.literal("array"), items: WorkflowValueTypeSchema })
        .strict(),
    ]),
);
export const WorkflowFieldSchema: z.ZodType<WorkflowField> = z
  .object({ name: WorkflowFieldNameSchema, type: WorkflowValueTypeSchema })
  .strict();
export const WorkflowValueSchema = z.json();
export type WorkflowValue = z.infer<typeof WorkflowValueSchema>;
export const WorkflowValuesSchema = z.record(
  WorkflowFieldNameSchema,
  WorkflowValueSchema,
);

export function workflowTypeLabel(type: WorkflowValueType): string {
  return typeof type === "string" ? type : type.kind;
}
export function sameWorkflowType(
  a: WorkflowValueType,
  b: WorkflowValueType,
): boolean {
  if (typeof a === "string" || typeof b === "string") return a === b;
  if (a.kind !== b.kind) return false;
  if (a.kind === "array" && b.kind === "array")
    return sameWorkflowType(a.items, b.items);
  if (a.kind === "object" && b.kind === "object")
    return (
      a.fields.length === b.fields.length &&
      a.fields.every((field) => {
        const other = b.fields.find((f) => f.name === field.name);
        return !!other && sameWorkflowType(field.type, other.type);
      })
    );
  return false;
}
/** All declared fields are required. References carry identity, never a client
 * supplied entity snapshot; the server resolves ownership inside the workspace. */
export function matchesWorkflowValue(
  type: WorkflowValueType,
  value: unknown,
): value is WorkflowValue {
  if (type === "string")
    return typeof value === "string" && value.length <= 20000;
  if (type === "number")
    return typeof value === "number" && Number.isFinite(value);
  if (type === "boolean") return typeof value === "boolean";
  if (typeof type === "string")
    return z
      .object({ kind: z.literal(type), id: z.uuid() })
      .strict()
      .safeParse(value).success;
  if (type.kind === "array")
    return (
      Array.isArray(value) &&
      value.length <= 200 &&
      value.every((v) => matchesWorkflowValue(type.items, v))
    );
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    Object.keys(record).length === type.fields.length &&
    type.fields.every(
      (field) =>
        Object.hasOwn(record, field.name) &&
        matchesWorkflowValue(field.type, record[field.name]),
    )
  );
}
export function workflowValuesProblems(
  fields: WorkflowField[],
  values: Record<string, unknown>,
): string[] {
  return [
    ...Object.keys(values)
      .filter((name) => !fields.some((f) => f.name === name))
      .map((name) => `Unknown input ${name}`),
    ...fields.flatMap((field) =>
      !Object.hasOwn(values, field.name)
        ? [`${field.name} is required`]
        : !matchesWorkflowValue(field.type, values[field.name])
          ? [`${field.name} must be ${workflowTypeLabel(field.type)}`]
          : [],
    ),
  ];
}
export function workflowResourceReferences(
  type: WorkflowValueType,
  value: WorkflowValue,
): { kind: WorkflowResourceKind; id: string }[] {
  if (typeof type === "string")
    return WorkflowResourceKindSchema.safeParse(type).success &&
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      typeof value.id === "string"
      ? [{ kind: type as WorkflowResourceKind, id: value.id }]
      : [];
  if (type.kind === "array")
    return Array.isArray(value)
      ? value.flatMap((item) => workflowResourceReferences(type.items, item))
      : [];
  return value && typeof value === "object" && !Array.isArray(value)
    ? type.fields.flatMap((field) =>
        workflowResourceReferences(field.type, value[field.name]!),
      )
    : [];
}
