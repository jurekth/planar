import { fixtureView } from "@/features/workspace";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCheck, Clock } from "lucide-react";
import { Presence } from "@/components/presence";
import { useWorkspace } from "@/mocks/workspace-store";
import { policies } from "@/mocks/workspace";
import {
  approvalPermission,
  approvalSatisfied,
  isStale,
  matchesApprover,
} from "@/lib/permissions";
import {
  ViewHeader,
  ListToolbar,
  GroupHeading,
} from "@/components/view-layout";
import { PageState } from "@/components/page-state";
import { Dialog } from "@newfront/ui/components/dialog";
import { OriginBadge } from "@/components/origin-badge";
import type { AttentionItem } from "@/types/workspace";
export const Route = createFileRoute("/_authenticated/attention")({
  component: fixtureView(Attention, "Attention"),
});
function Attention() {
  const s = useWorkspace();
  const [scope, setScope] = useState("default");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<string>();
  const [checked, setChecked] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [reply, setReply] = useState<string>();
  const [handoff, setHandoff] = useState("");
  const rows = s.attention
    .filter(
      (i) =>
        i.status === "waiting" &&
        (s.teamId === "all" || i.teamId === s.teamId) &&
        i.title.toLowerCase().includes(filter.toLowerCase()) &&
        (scope === "everything" ||
          (scope === "mine" && i.routing.ownerId === s.userId) ||
          (scope === "teams" && s.currentUser.teamIds.includes(i.teamId)) ||
          (scope === "unassigned" && !i.routing.ownerId) ||
          (scope === "default" &&
            (i.routing.ownerId === s.userId ||
              (!i.routing.ownerId &&
                s.currentUser.teamIds.includes(i.teamId))))),
    )
    .sort(
      (a, b) =>
        Number(isStale(b)) - Number(isStale(a)) ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );
  const item = s.attention.find((i) => i.id === selected);
  const owner = (i: AttentionItem) =>
    i.routing.ownerId
      ? s.members.find((m) => m.id === i.routing.ownerId)?.name
      : i.routing.eligible
          .map((a) =>
            a.kind === "team"
              ? `${s.teams.find((t) => t.id === a.id)?.name} team`
              : a.kind === "person"
                ? s.members.find((m) => m.id === a.id)?.name
                : a.id,
          )
          .join(", ");
  function activity(targetId: string, body: string, parentId?: string) {
    s.setActivities((a) => [
      ...a,
      {
        id: crypto.randomUUID(),
        actorId: s.userId,
        actorKind: "human",
        body,
        at: new Date().toISOString(),
        targetId,
        parentId,
      },
    ]);
  }
  function approve(ids: string[]) {
    if (!s.mock) return;
    const eligible = s.attention.filter(
      (i) =>
        ids.includes(i.id) &&
        !approvalPermission(s.currentUser, i) &&
        (!i.decisionOptions?.length || !!i.selectedOptionId),
    );
    eligible.forEach((i) => activity(i.id, "Approved this checkpoint"));
    s.setAttention((items) =>
      items.map((i) => {
        if (!eligible.some((e) => e.id === i.id)) return i;
        const next = {
          ...i,
          approvals: [
            ...i.approvals,
            { memberId: s.userId, at: new Date().toISOString() },
          ],
        };
        const policy = policies.find((p) => p.id === i.policyId)!;
        return {
          ...next,
          status: approvalSatisfied(next, policy, s.members)
            ? "approved"
            : "waiting",
        };
      }),
    );
    setChecked([]);
  }

  const decisionReason =
    item?.decisionOptions?.length && !item.selectedOptionId
      ? "Choose a decision option before approving."
      : undefined;
  const bulk =
    checked.length > 0 &&
    checked.every((id) => {
      const i = s.attention.find((a) => a.id === id)!;
      return (
        policies.find((p) => p.id === i.policyId)?.allowBulk &&
        i.risk === "low" &&
        !approvalPermission(s.currentUser, i)
      );
    });
  return (
    <section>
      <ViewHeader
        title="Attention"
        subtitle={
          s.teamId === "all"
            ? "All teams"
            : s.teams.find((t) => t.id === s.teamId)?.name
        }
        actions={<span className="row-meta">{rows.length} waiting</span>}
      />
      <ListToolbar
        search={filter}
        onSearch={setFilter}
        searchLabel="Filter attention"
      >
        <select
          aria-label="Attention scope"
          className="pipeline-filter"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
        >
          <option value="default">
            Assigned to me + claimable in my teams
          </option>
          <option value="mine">Assigned to me</option>
          <option value="teams">My teams</option>
          <option value="unassigned">Unassigned (claimable)</option>
          <option value="everything">Everything</option>
        </select>
        {checked.length > 0 && (
          <span
            title={
              bulk
                ? "Approve low-risk items locally"
                : "Bulk approval requires eligible low-risk items and a policy allowing batches"
            }
          >
            <button
              className="tab-pill"
              disabled={!bulk}
              onClick={() => approve(checked)}
            >
              Approve {checked.length}
            </button>
          </span>
        )}
      </ListToolbar>
      {s.mock && (
        <div className="sample-notice">
          Sample workspace · claims, comments and approvals update local state
          only.
        </div>
      )}
      <GroupHeading title="Waiting on people" count={rows.length} />
      {!rows.length ? (
        <PageState
          kind="empty"
          title="Nothing needs your attention"
          description={
            s.mock
              ? "Try another scope or team."
              : "Team routing is not connected. Add ?mock=1 to explore sample data."
          }
        />
      ) : (
        <div className="data-list">
          {rows.map((i) => (
            <div className="data-row attention-row" key={i.id}>
              <input
                type="checkbox"
                aria-label={`Select ${i.title}`}
                checked={checked.includes(i.id)}
                onChange={(e) =>
                  setChecked((c) =>
                    e.target.checked
                      ? [...c, i.id]
                      : c.filter((id) => id !== i.id),
                  )
                }
              />
              <CheckCheck className="size-4 attention-color" />
              <button
                className="row-title text-left"
                onClick={() => {
                  setSelected(i.id);
                  setComment("");
                  setHandoff("");
                  setReply(undefined);
                }}
              >
                {i.title}
                <small className="block row-meta">
                  Waiting on: {owner(i)}
                  {i.step &&
                    ` · ${i.step.name} — step ${i.step.index} of ${i.step.total}`}
                </small>
              </button>
              <OriginBadge origin={i.origin} />
              {i.origin.runId && (
                <Link
                  className="tab-pill"
                  to="/workflow-run/$runId"
                  params={{ runId: i.origin.runId }}
                  search={{ node: i.origin.nodeId }}
                >
                  Pipeline
                </Link>
              )}
              {isStale(i) && (
                <span className="overdue">
                  <Clock className="size-3" />
                  Overdue
                </span>
              )}
              <span className="row-meta">
                {i.approvals.length}/
                {policies.find((p) => p.id === i.policyId)?.requiredCount}
              </span>
            </div>
          ))}
        </div>
      )}
      {item && (
        <Dialog
          title={item.id}
          onClose={() => setSelected(undefined)}
          className="work-dialog"
        >
          <div className="screen-body">
            <h2 className="detail-title">{item.title}</h2>
            <OriginBadge origin={item.origin} />
            <p className="my-4">Waiting on: {owner(item)}</p>
            <div className="flex items-center gap-2 row-meta">
              <Presence memberIds={item.viewers} /> Viewing (sample)
            </div>
            <h3 className="mt-6 font-medium">Evidence</h3>
            <p className="my-3">{item.evidence}</p>
            {item.decisionOptions && (
              <fieldset
                className="workspace-form my-4"
                disabled={s.currentUser.role === "Viewer"}
              >
                <legend>Choose a decision</legend>
                {item.decisionOptions.map((option) => (
                  <label key={option.id}>
                    <span>
                      <input
                        type="radio"
                        name="decision-option"
                        checked={item.selectedOptionId === option.id}
                        onChange={() =>
                          s.setAttention((items) =>
                            items.map((i) =>
                              i.id === item.id
                                ? { ...i, selectedOptionId: option.id }
                                : i,
                            ),
                          )
                        }
                      />{" "}
                      {option.label}
                    </span>
                    <small>{option.description}</small>
                  </label>
                ))}
              </fieldset>
            )}
            <div className="approval-bar flex-wrap">
              <span>
                {item.approvals.length}/
                {policies.find((p) => p.id === item.policyId)?.requiredCount}{" "}
                approvals ·{" "}
                {policies
                  .find((p) => p.id === item.policyId)
                  ?.requiredRoles.join(", ") || "Eligible reviewer"}
              </span>
              <span
                title={
                  approvalPermission(s.currentUser, item) || decisionReason
                }
              >
                <button
                  className="tab-pill"
                  disabled={
                    !!approvalPermission(s.currentUser, item) ||
                    !!decisionReason
                  }
                  onClick={() => approve([item.id])}
                >
                  Approve
                </button>
              </span>
              <button
                className="tab-pill"
                disabled={!!approvalPermission(s.currentUser, item)}
                onClick={() => {
                  s.setAttention((a) =>
                    a.map((i) =>
                      i.id === item.id
                        ? { ...i, status: "changes requested" }
                        : i,
                    ),
                  );
                  activity(item.id, "Requested changes");
                }}
              >
                Request changes
              </button>
            </div>
            {!item.routing.ownerId && (
              <button
                className="tab-pill"
                disabled={
                  s.currentUser.role === "Viewer" ||
                  !item.routing.eligible.some((a) =>
                    matchesApprover(s.currentUser, a),
                  )
                }
                onClick={() => {
                  s.setAttention((a) =>
                    a.map((i) =>
                      i.id === item.id
                        ? { ...i, routing: { ...i.routing, ownerId: s.userId } }
                        : i,
                    ),
                  );
                  activity(item.id, "Claimed this checkpoint");
                }}
              >
                Take this
              </button>
            )}
            <div className="workspace-form mt-4">
              <label>
                Hand off to
                <select
                  value={handoff}
                  onChange={(e) => setHandoff(e.target.value)}
                >
                  <option value="">Choose eligible person</option>
                  {s.members
                    .filter(
                      (m) =>
                        m.role !== "Viewer" &&
                        item.routing.eligible.some((a) =>
                          matchesApprover(m, a),
                        ),
                    )
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                {reply ? "Thread reply" : "Comment or handoff context"}
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Add context, @mention a teammate…"
                />
              </label>
              <div className="flex gap-2">
                <button
                  className="tab-pill"
                  disabled={
                    !comment.trim() ||
                    s.currentUser.role === "Viewer" ||
                    (!!handoff &&
                      s.currentUser.role !== "Admin" &&
                      item.routing.ownerId !== s.userId)
                  }
                  onClick={() => {
                    if (handoff) {
                      s.setAttention((a) =>
                        a.map((i) =>
                          i.id === item.id
                            ? {
                                ...i,
                                routing: { ...i.routing, ownerId: handoff },
                              }
                            : i,
                        ),
                      );
                      activity(
                        item.id,
                        `Handed off to @${handoff}: ${comment}`,
                      );
                    } else activity(item.id, comment, reply);
                    setComment("");
                    setHandoff("");
                    setReply(undefined);
                  }}
                >
                  {handoff ? "Hand off with comment" : "Post comment"}
                </button>
                {reply && (
                  <button
                    className="tab-pill"
                    onClick={() => setReply(undefined)}
                  >
                    Cancel reply
                  </button>
                )}
              </div>
            </div>
            <h3 className="mt-6 font-medium">Activity and threads</h3>
            {s.activities
              .filter((a) => a.targetId === item.id && !a.parentId)
              .map((a) => (
                <div key={a.id} className="activity-thread">
                  <p className="row-meta">
                    {a.actorKind === "agent"
                      ? a.actorId
                      : s.members.find((m) => m.id === a.actorId)?.name}{" "}
                    · {new Date(a.at).toLocaleString()}
                  </p>
                  <p>{a.body}</p>
                  <button className="tab-pill" onClick={() => setReply(a.id)}>
                    Reply
                  </button>
                  {s.activities
                    .filter((r) => r.parentId === a.id)
                    .map((r) => (
                      <div className="ml-6 mt-2" key={r.id}>
                        <span className="row-meta">
                          {s.members.find((m) => m.id === r.actorId)?.name}
                        </span>
                        <p>{r.body}</p>
                      </div>
                    ))}
                </div>
              ))}
          </div>
        </Dialog>
      )}
    </section>
  );
}
