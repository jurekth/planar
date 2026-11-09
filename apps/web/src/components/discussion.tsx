import { useState } from "react";
import { useWorkspace } from "@/mocks/workspace-store";
export function Discussion({ targetId }: { targetId: string }) {
  const s = useWorkspace();
  const [body, setBody] = useState("");
  const [parentId, setParentId] = useState<string>();
  const rows = s.activities.filter((a) => a.targetId === targetId);
  return (
    <div>
      <h3 className="font-medium my-4">Discussion</h3>
      {rows
        .filter((a) => !a.parentId)
        .map((a) => (
          <div key={a.id} className="activity-thread">
            <p className="row-meta">
              {a.actorKind === "agent"
                ? a.actorId
                : s.members.find((m) => m.id === a.actorId)?.name}{" "}
              · {new Date(a.at).toLocaleString()}
            </p>
            <p>{a.body}</p>
            <button className="tab-pill" onClick={() => setParentId(a.id)}>
              Reply
            </button>
            {rows
              .filter((r) => r.parentId === a.id)
              .map((r) => (
                <p className="ml-6 my-2" key={r.id}>
                  {s.members.find((m) => m.id === r.actorId)?.name}: {r.body}
                </p>
              ))}
          </div>
        ))}
      <div className="workspace-form">
        <label>
          {parentId ? "Reply to thread" : "Add comment"}
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="@mention a teammate…"
          />
        </label>
        <div className="flex gap-1">
          {s.members
            .filter(
              (m) =>
                body.endsWith("@") ||
                (body.match(/@\w+$/)?.[0] &&
                  m.name
                    .toLowerCase()
                    .includes(body.match(/@(\w+)$/)?.[1]?.toLowerCase() || "")),
            )
            .slice(0, 6)
            .map((m) => (
              <button
                key={m.id}
                className="tab-pill"
                onClick={() => setBody((b) => b.replace(/@\w*$/, `@${m.id} `))}
              >
                {m.name}
              </button>
            ))}
        </div>
        <div>
          <button
            className="tab-pill"
            disabled={
              !s.mock || s.currentUser.role === "Viewer" || !body.trim()
            }
            onClick={() => {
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
              setBody("");
              setParentId(undefined);
            }}
          >
            Post locally
          </button>
          {parentId && (
            <button className="tab-pill" onClick={() => setParentId(undefined)}>
              Cancel reply
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
