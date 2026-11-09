import { fixtureView } from "@/features/workspace";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useWorkspace } from "@/mocks/workspace-store";
import { policies } from "@/mocks/workspace";
import { ViewHeader } from "@/components/view-layout";
import { PageState } from "@/components/page-state";
import type {
  ApproverRole,
  NotificationPreferences,
  WorkspaceRole,
} from "@/types/workspace";
export const Route = createFileRoute("/_authenticated/team-settings")({
  component: fixtureView(TeamSettings, "Team settings"),
});
function TeamSettings() {
  const s = useWorkspace();
  const [section, setSection] = useState("members");
  const admin = s.currentUser.role === "Admin";
  const pref = s.notifications.find((n) => n.memberId === s.userId);
  function preferences(next: Partial<NotificationPreferences>) {
    s.setNotifications((ns) =>
      ns.map((n) => (n.memberId === s.userId ? { ...n, ...next } : n)),
    );
  }
  return (
    <section>
      <ViewHeader title="Settings" subtitle="Workspace and teams" />
      {s.mock && (
        <div className="sample-notice">
          Sample settings · all changes stay in local preview state.
        </div>
      )}
      <div className="settings-layout">
        <nav aria-label="Workspace settings">
          {(
            [
              ["members", "Members and roles"],
              ["teams", "Team defaults"],
              ["notifications", "My notifications"],
              ["policies", "Checkpoint policies"],
              ["safety", "Automation safety"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              className="sidebar-link"
              aria-current={section === id ? "page" : undefined}
              onClick={() => setSection(id)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="settings-content">
          {!s.mock ? (
            <PageState
              kind="empty"
              title="Workspace settings are not connected"
              description="Use ?mock=1 to explore the local settings contract."
            />
          ) : (
            <>
              {section === "members" && (
                <>
                  <h2>Members and roles</h2>
                  <p>
                    Approver roles supplement workspace permissions. Viewers
                    cannot approve.
                  </p>
                  {!admin && <p role="status">Only Admins can edit roles.</p>}
                  {s.members.map((m) => (
                    <div className="settings-row flex-wrap" key={m.id}>
                      <div>
                        {m.name}
                        <p>
                          {m.teamIds
                            .map((id) => s.teams.find((t) => t.id === id)?.name)
                            .join(", ")}
                        </p>
                      </div>
                      <select
                        aria-label={`${m.name} workspace role`}
                        disabled={!admin}
                        title={
                          !admin ? "Only Admins can edit roles" : undefined
                        }
                        value={m.role}
                        onChange={(e) =>
                          s.setMembers((ms) =>
                            ms.map((x) =>
                              x.id === m.id
                                ? {
                                    ...x,
                                    role: e.target.value as WorkspaceRole,
                                  }
                                : x,
                            ),
                          )
                        }
                      >
                        {["Admin", "Member", "Viewer"].map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                      <div>
                        {(
                          [
                            "Security approver",
                            "Release approver",
                          ] as ApproverRole[]
                        ).map((r) => (
                          <label className="block" key={r}>
                            <input
                              type="checkbox"
                              disabled={!admin}
                              checked={m.approverRoles.includes(r)}
                              onChange={(e) =>
                                s.setMembers((ms) =>
                                  ms.map((x) =>
                                    x.id === m.id
                                      ? {
                                          ...x,
                                          approverRoles: e.target.checked
                                            ? [...x.approverRoles, r]
                                            : x.approverRoles.filter(
                                                (v) => v !== r,
                                              ),
                                        }
                                      : x,
                                  ),
                                )
                              }
                            />{" "}
                            {r}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </>
              )}
              {section === "teams" && (
                <>
                  <h2>Team defaults</h2>
                  <p>
                    Defaults for new work. Changes apply to this preview only.
                  </p>
                  {s.teams
                    .filter((t) => s.teamId === "all" || t.id === s.teamId)
                    .map((t) => (
                      <fieldset
                        key={t.id}
                        className="workspace-form my-6"
                        disabled={!admin}
                      >
                        <legend className="font-medium">{t.name}</legend>
                        <label>
                          Default checkpoint policy
                          <select
                            value={t.policyId}
                            onChange={(e) =>
                              s.setTeams((ts) =>
                                ts.map((x) =>
                                  x.id === t.id
                                    ? { ...x, policyId: e.target.value }
                                    : x,
                                ),
                              )
                            }
                          >
                            {policies.map((p) => (
                              <option value={p.id} key={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Default repositories (comma separated)
                          <input
                            value={t.repos.join(", ")}
                            onChange={(e) =>
                              s.setTeams((ts) =>
                                ts.map((x) =>
                                  x.id === t.id
                                    ? {
                                        ...x,
                                        repos: e.target.value
                                          .split(",")
                                          .map((v) => v.trim()),
                                      }
                                    : x,
                                ),
                              )
                            }
                          />
                        </label>
                        <label>
                          Team agents (comma separated)
                          <input
                            value={t.agents.join(", ")}
                            onChange={(e) =>
                              s.setTeams((ts) =>
                                ts.map((x) =>
                                  x.id === t.id
                                    ? {
                                        ...x,
                                        agents: e.target.value
                                          .split(",")
                                          .map((v) => v.trim()),
                                      }
                                    : x,
                                ),
                              )
                            }
                          />
                        </label>
                        <label>
                          <span>
                            <input
                              type="checkbox"
                              checked={t.notifyOnFailure}
                              onChange={(e) =>
                                s.setTeams((ts) =>
                                  ts.map((x) =>
                                    x.id === t.id
                                      ? {
                                          ...x,
                                          notifyOnFailure: e.target.checked,
                                        }
                                      : x,
                                  ),
                                )
                              }
                            />{" "}
                            Notify team on failures
                          </span>
                        </label>
                      </fieldset>
                    ))}
                </>
              )}
              {section === "notifications" && pref && (
                <>
                  <h2>My notifications</h2>
                  <p>
                    Delivery is mocked. No email or Slack messages are sent.
                  </p>
                  <div className="workspace-form">
                    {(["plan", "decision", "review", "deploy"] as const).map(
                      (type) => (
                        <label key={type}>
                          <span>
                            <input
                              type="checkbox"
                              checked={pref.types.includes(type)}
                              onChange={(e) =>
                                preferences({
                                  types: e.target.checked
                                    ? [...pref.types, type]
                                    : pref.types.filter((t) => t !== type),
                                })
                              }
                            />{" "}
                            {type}
                          </span>
                        </label>
                      ),
                    )}
                    <h3>Channels</h3>
                    {(["in-app", "email", "Slack mock"] as const).map(
                      (channel) => (
                        <label key={channel}>
                          <span>
                            <input
                              type="checkbox"
                              checked={pref.channels.includes(channel)}
                              onChange={(e) =>
                                preferences({
                                  channels: e.target.checked
                                    ? [...pref.channels, channel]
                                    : pref.channels.filter(
                                        (t) => t !== channel,
                                      ),
                                })
                              }
                            />{" "}
                            {channel}
                          </span>
                        </label>
                      ),
                    )}
                    <label>
                      Quiet hours start
                      <input
                        type="time"
                        value={pref.quietStart}
                        onChange={(e) =>
                          preferences({ quietStart: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Quiet hours end
                      <input
                        type="time"
                        value={pref.quietEnd}
                        onChange={(e) =>
                          preferences({ quietEnd: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Timezone
                      <select
                        value={pref.timezone}
                        onChange={(e) =>
                          preferences({ timezone: e.target.value })
                        }
                      >
                        {[
                          "Europe/Berlin",
                          "UTC",
                          "America/New_York",
                          "Asia/Tokyo",
                        ].map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </>
              )}
              {section === "policies" && (
                <>
                  <h2>Checkpoint policies</h2>
                  <p>
                    One policy governs manual runs, automations and workflow
                    checkpoints.
                  </p>
                  {policies.map((p) => (
                    <div className="activity-thread" key={p.id}>
                      <h3>{p.name}</h3>
                      <p className="row-meta">
                        {p.requiredCount} distinct eligible approver(s)
                        {p.requiredRoles.length
                          ? ` including ${p.requiredRoles.join(", ")}`
                          : ""}{" "}
                        ·{" "}
                        {p.allowBulk
                          ? "Low-risk batches allowed"
                          : "Individual review"}
                      </p>
                      <p>
                        Plan approval:{" "}
                        {p.planApproval ? "required" : "optional"} · Code
                        review: {p.reviewRequired ? "required" : "optional"} ·
                        Production approval:{" "}
                        {p.productionApproval ? "required" : "optional"}
                      </p>
                    </div>
                  ))}
                </>
              )}
              {section === "safety" && (
                <>
                  <h2>Automation safety</h2>
                  <p>
                    Pause prevents new simulated runs across every team.
                    Existing work remains visible.
                  </p>
                  <div className="settings-row">
                    <label htmlFor="pause-all">Pause all automations</label>
                    <input
                      id="pause-all"
                      type="checkbox"
                      disabled={!admin}
                      title={
                        !admin
                          ? "Only Admins can change the global kill switch"
                          : undefined
                      }
                      checked={s.paused}
                      onChange={(e) => s.setPaused(e.target.checked)}
                    />
                  </div>
                  {s.paused && (
                    <p role="status">All automations paused locally.</p>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
