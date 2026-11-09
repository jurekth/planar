import { fixtureView } from "@/features/workspace";
import { createFileRoute } from "@tanstack/react-router";
import { useWorkspace } from "@/mocks/workspace-store";
import { ViewHeader, GroupHeading } from "@/components/view-layout";
import { PageState } from "@/components/page-state";
export const Route = createFileRoute("/_authenticated/workload")({
  component: fixtureView(Workload, "Agents"),
});
function Workload() {
  const s = useWorkspace();
  return (
    <section>
      <ViewHeader
        title="Team workload"
        subtitle="Waiting decisions and agent ownership"
      />
      {s.mock && (
        <div className="sample-notice">
          Sample workload · counts reflect local routing.
        </div>
      )}
      <GroupHeading title="People" />
      {!s.members.length ? (
        <PageState
          kind="empty"
          title="No team workload data"
          description="Team workload requires a backend connection. Sample data is available with ?mock=1."
        />
      ) : (
        s.members
          .filter((m) => s.teamId === "all" || m.teamIds.includes(s.teamId))
          .map((m) => (
            <div className="data-row" key={m.id}>
              <span className="row-title">{m.name}</span>
              <span className="row-meta">{m.role}</span>
              <span>
                {
                  s.attention.filter(
                    (a) =>
                      a.status === "waiting" &&
                      a.routing.ownerId === m.id &&
                      (s.teamId === "all" || a.teamId === s.teamId),
                  ).length
                }{" "}
                assigned decisions
              </span>
            </div>
          ))
      )}
      <GroupHeading title="Agents" />
      {s.teams
        .filter((t) => s.teamId === "all" || t.id === s.teamId)
        .flatMap((t) =>
          t.agents.map((a) => (
            <div key={`${t.id}-${a}`} className="data-row">
              <span className="row-title">{a}</span>
              <span className="row-meta">{t.name}</span>
              <span>
                {
                  s.automations.filter(
                    (x) =>
                      x.teamId === t.id &&
                      x.agent === a &&
                      x.status === "active",
                  ).length
                }{" "}
                active rules ·{" "}
                {s.workflowRuns
                  .filter((r) => r.teamId === t.id)
                  .reduce(
                    (count, r) =>
                      count +
                      r.nodes.filter(
                        (n) =>
                          n.status === "running" &&
                          s.versions
                            .find(
                              (v) =>
                                v.workflowId === r.workflowId &&
                                v.version === r.version,
                            )
                            ?.definition.nodes.some(
                              (step) =>
                                step.id === n.nodeId &&
                                step.type === "agent" &&
                                step.config.agent.toLowerCase() ===
                                  a.toLowerCase(),
                            ),
                      ).length,
                    0,
                  )}{" "}
                busy
              </span>
            </div>
          )),
        )}
    </section>
  );
}
