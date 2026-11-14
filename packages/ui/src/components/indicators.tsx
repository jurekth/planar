import type { ReactNode } from "react";
export type IssueStatus = "backlog" | "active" | "done" | "canceled";
export type RunState =
  | "pending"
  | "running"
  | "waiting_on_human"
  | "failed"
  | "succeeded"
  | "skipped"
  | "canceled";

// State indicators shared by lists, detail views and run summaries. Colour always
// comes from the `--status-*` tokens via `data-state`, so light and dark stay in sync,
// and no state is signalled by colour alone: each has a distinct glyph or shape.

export const runStateLabels: Record<RunState, string> = {
  pending: "Pending",
  running: "Running",
  waiting_on_human: "Waiting for review",
  failed: "Failed",
  succeeded: "Succeeded",
  skipped: "Skipped",
  canceled: "Canceled",
};

const RING = { cx: 8, cy: 8, r: 5.25 } as const;

function Svg({
  state,
  kind,
  label,
  size,
  children,
}: {
  state: string;
  kind: "issue" | "run";
  label?: string;
  size: number;
  children: ReactNode;
}) {
  return (
    <svg
      className="state-icon"
      data-kind={kind}
      data-state={state}
      viewBox="0 0 16 16"
      width={size}
      height={size}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {children}
    </svg>
  );
}

const Check = <path d="M5.4 8.2l1.8 1.8 3.4-3.9" className="state-glyph" />;
const Cross = <path d="M6 6l4 4M10 6l-4 4" className="state-glyph" />;

export function IssueStatusIcon({
  status,
  size = 14,
  label,
}: {
  status: IssueStatus;
  size?: number;
  /** Accessible name; omit when the status is already named by adjacent text. */
  label?: string;
}) {
  return (
    <Svg state={status} kind="issue" label={label} size={size}>
      {status === "backlog" && (
        <circle {...RING} className="state-ring" strokeDasharray="2.1 2.3" />
      )}
      {status === "active" && (
        <>
          <circle {...RING} className="state-ring" />
          <path d="M8 4.6a3.4 3.4 0 0 1 0 6.8z" className="state-fill" />
        </>
      )}
      {status === "done" && (
        <>
          <circle cx="8" cy="8" r="6" className="state-fill" />
          {Check}
        </>
      )}
      {status === "canceled" && (
        <>
          <circle cx="8" cy="8" r="6" className="state-fill" />
          {Cross}
        </>
      )}
    </Svg>
  );
}

export function RunStateIcon({
  state,
  size = 14,
  label = true,
}: {
  state: RunState;
  size?: number;
  /** Set false when adjacent text already names the state. */
  label?: boolean;
}) {
  return (
    <Svg
      state={state}
      kind="run"
      label={label ? runStateLabels[state] : undefined}
      size={size}
    >
      {state === "pending" && (
        <circle {...RING} className="state-ring" strokeDasharray="2.1 2.3" />
      )}
      {state === "running" && (
        <>
          <circle {...RING} className="state-ring state-track" />
          <path d="M8 2.75a5.25 5.25 0 0 1 5.25 5.25" className="state-arc" />
        </>
      )}
      {state === "waiting_on_human" && (
        <>
          <circle {...RING} className="state-ring" />
          <path d="M6.6 5.9v4.2M9.4 5.9v4.2" className="state-glyph-solid" />
        </>
      )}
      {state === "succeeded" && (
        <>
          <circle cx="8" cy="8" r="6" className="state-fill" />
          {Check}
        </>
      )}
      {state === "failed" && (
        <>
          <circle cx="8" cy="8" r="6" className="state-fill" />
          {Cross}
        </>
      )}
      {state === "skipped" && (
        <>
          <circle {...RING} className="state-ring" />
          <path d="M5.9 10.1l4.2-4.2" className="state-glyph-solid" />
        </>
      )}
      {state === "canceled" && (
        <>
          <circle {...RING} className="state-ring" />
          <path d="M5.9 8h4.2" className="state-glyph-solid" />
        </>
      )}
    </Svg>
  );
}

export type RunStripSegment = { state: RunState; label: string };

/**
 * A row of small coloured bars, oldest to newest, one per run or step — the same
 * at-a-glance history GitHub shows for workflow runs. Only the most recent `limit`
 * segments are drawn; the accessible name summarises all of them.
 */
export function RunStrip({
  segments,
  limit = 12,
}: {
  segments: RunStripSegment[];
  limit?: number;
}) {
  if (!segments.length) return null;
  const visible = segments.slice(-limit);
  const counts = new Map<RunState, number>();
  for (const { state } of segments)
    counts.set(state, (counts.get(state) ?? 0) + 1);
  const summary = [...counts]
    .map(([state, count]) => `${count} ${runStateLabels[state].toLowerCase()}`)
    .join(", ");
  return (
    <span className="run-strip" role="img" aria-label={summary}>
      {visible.map((segment, index) => (
        <i
          key={index}
          className="run-strip-segment"
          data-state={segment.state}
          title={`${segment.label}: ${runStateLabels[segment.state]}`}
        />
      ))}
    </span>
  );
}
