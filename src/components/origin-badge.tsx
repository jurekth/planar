import { Link } from "@tanstack/react-router";
import type { Origin } from "@/types/workspace";
export function OriginBadge({
  origin,
  linked = true,
}: {
  origin: Origin;
  linked?: boolean;
}) {
  const kind =
    origin.kind === "human"
      ? "Human"
      : origin.kind === "schedule"
        ? "Scheduled"
        : origin.kind === "event"
          ? "Event"
          : "Automation";
  if (!linked)
    return (
      <span className="origin-badge" title={origin.summary}>
        {kind} · {origin.summary}
      </span>
    );
  return (
    <span className="origin-badge" title={origin.summary}>
      {kind} ·{" "}
      {origin.automationId ? (
        <Link
          to="/automation/$automationId"
          params={{ automationId: origin.automationId }}
        >
          {origin.summary}
        </Link>
      ) : !origin.workflowId ? (
        origin.summary
      ) : null}
      {origin.workflowId && (
        <>
          <span> {origin.automationId ? "· " : ""}</span>
          <Link
            to="/workflow/$workflowId"
            params={{ workflowId: origin.workflowId }}
          >
            {origin.automationId ? "Workflow" : origin.summary}
          </Link>
        </>
      )}
      {origin.runId && origin.nodeId && (
        <>
          {" "}
          ·{" "}
          <Link
            to="/workflow-run/$runId"
            params={{ runId: origin.runId }}
            search={{ node: origin.nodeId }}
          >
            {origin.nodeId}
          </Link>
        </>
      )}
    </span>
  );
}
