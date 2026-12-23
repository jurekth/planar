import type { WorkflowValue } from "@newfront/domain";
import { PinnedReferenceSchema } from "@newfront/domain";

/**
 * Read-only rendering of a workflow value: text inline, references as their
 * kind and version, and structured values as formatted JSON.
 */
export function ValueView({ value }: { value: WorkflowValue }) {
  if (value === null) return <span className="product-note">None</span>;
  if (typeof value !== "object") return <span>{String(value)}</span>;
  const reference = PinnedReferenceSchema.safeParse(value);
  if (reference.success) {
    const ref = reference.data;
    return (
      <code className="value-ref">
        {ref.kind.replaceAll("_", " ")} {ref.id.slice(0, 8)}
        {ref.kind === "issue"
          ? ` · v${ref.version}`
          : ref.kind === "project"
            ? ` · r${ref.revision}`
            : ref.kind === "code_change"
              ? ` · ${ref.headRevision.slice(0, 7)}`
              : ""}
      </code>
    );
  }
  return <pre className="wf-json-value">{JSON.stringify(value, null, 2)}</pre>;
}
