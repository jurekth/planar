import { useWorkspace } from "@/mocks/workspace-store";
export function WorkspaceControls({ menu = false }: { menu?: boolean }) {
  const s = useWorkspace();
  return (
    <div
      className={`team-controls ${menu ? "team-controls-menu" : "sidebar-label"}`}
    >
      <label>
        <span className="sr-only">Selected team</span>
        <select
          aria-label="Selected team"
          value={s.teamId}
          onChange={(e) => s.setTeamId(e.target.value)}
        >
          <option value="all">All teams</option>
          {s.teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      {s.mock && (
        <label>
          <span>Preview as</span>
          <select
            aria-label="Mock current user"
            value={s.userId}
            onChange={(e) => s.setUserId(e.target.value)}
          >
            {s.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.role}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
