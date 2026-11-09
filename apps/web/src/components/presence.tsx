import { useWorkspace } from "@/mocks/workspace-store";
import { Avatar, AvatarFallback } from "@newfront/ui/components/avatar";
export function Presence({ memberIds }: { memberIds: string[] }) {
  const s = useWorkspace();
  return (
    <div
      className="flex items-center gap-1"
      aria-label="People viewing (sample)"
    >
      {memberIds.map((id) => {
        const member = s.members.find((m) => m.id === id);
        return member ? (
          <span key={id} title={`${member.name} · viewing (sample)`}>
            <Avatar className="size-6">
              <AvatarFallback>
                {member.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")}
              </AvatarFallback>
            </Avatar>
          </span>
        ) : null;
      })}
    </div>
  );
}
