import {
  PinnedReferenceSchema,
  referenceKey,
  type OutputRef,
  type WorkflowValue,
} from "@newfront/domain";
import type { RunState } from "./types";

/** A step read a value that is not available; the run fails closed. */
export class ResolutionError extends Error {}

/**
 * Resolves a binding from the producer's current successful activation. Paths
 * descend into object fields and into the typed fields of pinned references,
 * read from the run's snapshots, never from current state.
 */
export function resolveRef(
  state: Pick<RunState, "outputs" | "references">,
  ref: OutputRef,
): WorkflowValue {
  const produced = state.outputs[ref.nodeId];
  if (!produced || !Object.hasOwn(produced.values, ref.output))
    throw new ResolutionError(`${ref.output} is not available`);
  let value: WorkflowValue = produced.values[ref.output]!;
  for (const field of ref.path ?? []) {
    const reference = PinnedReferenceSchema.safeParse(value);
    const record: Record<string, WorkflowValue> | undefined = reference.success
      ? state.references[referenceKey(reference.data)]
      : value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, WorkflowValue>)
        : undefined;
    if (!record || !Object.hasOwn(record, field))
      throw new ResolutionError(
        `${[ref.output, ...(ref.path ?? [])].join(".")} is not available`,
      );
    value = record[field]!;
  }
  return value;
}
