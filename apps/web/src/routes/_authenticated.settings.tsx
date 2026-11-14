import { Form } from "@newfront/ui/components/primitives";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Select } from "@newfront/ui/components/select";
import { MembershipRoleSchema } from "@newfront/domain";
import { Avatar, AvatarFallback } from "@newfront/ui/components/avatar";
import { QueryFailure } from "@/components/page-state";
import {
  SettingsGroup,
  SettingsPage,
  SettingsRow,
  useProductWorkspace,
} from "@/features/workspace";
import { client } from "@/utils/orpc";
import { useCommand, useProductQuery } from "@/features/work";
import { CommandError } from "@/features/work";
export const Route = createFileRoute("/_authenticated/settings")({
  component: Settings,
});
function Settings() {
  const { workspace, identity } = useProductWorkspace(),
    command = useCommand();
  const [name, setName] = useState(workspace.organisation.name),
    [email, setEmail] = useState(""),
    [role, setRole] = useState("member"),
    [newWorkspace, setNewWorkspace] = useState("");
  const organisationId = workspace.organisation.id,
    owner = workspace.role === "owner";
  const members = useProductQuery(["members"], (signal) =>
    client.workspaces.members({ organisationId }, { signal }),
  );
  async function add(event: FormEvent) {
    event.preventDefault();
    const result = await command.run(
      `member:${email}:${role}`,
      async (idempotencyKey) => {
        await client.workspaces.setMember({
          organisationId,
          email,
          role: MembershipRoleSchema.parse(role),
          idempotencyKey,
        });
        return true;
      },
    );
    if (result) setEmail("");
  }
  const roleOptions = [
    { value: "viewer", label: "Viewer" },
    { value: "member", label: "Member" },
    { value: "owner", label: "Owner" },
  ];
  function setRoleFor(email: string, next: string) {
    void command.run(`member:${email}:${next}`, async (idempotencyKey) => {
      await client.workspaces.setMember({
        organisationId,
        email,
        role: MembershipRoleSchema.parse(next),
        idempotencyKey,
      });
      return true;
    });
  }
  return (
    <SettingsPage title="Members and roles">
      <CommandError error={command.error} />
      <SettingsGroup title="Workspace">
        <Form
          className="contents"
          onSubmit={(e) => {
            e.preventDefault();
            void command.run(`rename:${name}`, (idempotencyKey) =>
              client.workspaces.rename({
                organisationId,
                name,
                idempotencyKey,
              }),
            );
          }}
        >
          <SettingsRow label="Name">
            <Input
              required
              aria-label="Workspace name"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!owner}
            />
            {owner && (
              <Button
                type="submit"
                disabled={
                  command.pending || name === workspace.organisation.name
                }
              >
                Save
              </Button>
            )}
          </SettingsRow>
        </Form>
      </SettingsGroup>
      <SettingsGroup
        title="Members"
        description="Owners manage membership and policies, members edit issues and automation, viewers read."
      >
        {members.isError && (
          <QueryFailure
            error={members.error}
            onRetry={() => void members.refetch()}
          />
        )}
        {members.data?.map((member) => (
          <div className="settings-item settings-member" key={member.userId}>
            <Avatar>
              <AvatarFallback>
                {member.name.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="settings-item-text">
              <div className="settings-item-label">
                {member.name}
                {member.userId === identity.id && (
                  <span className="text-muted-foreground"> (you)</span>
                )}
              </div>
              <div className="settings-item-note">{member.email}</div>
            </div>
            <div className="settings-item-control">
              {owner ? (
                <Select
                  variant="ghost"
                  aria-label={`Role for ${member.name}`}
                  value={member.role}
                  disabled={command.pending}
                  options={roleOptions}
                  onValueChange={(next) => {
                    if (next !== member.role) setRoleFor(member.email, next);
                  }}
                />
              ) : (
                <span className="text-muted-foreground capitalize">
                  {member.role}
                </span>
              )}
              {owner && (
                <Button
                  variant="ghost"
                  disabled={command.pending}
                  onClick={() =>
                    void command.run(
                      `remove:${member.userId}`,
                      (idempotencyKey) =>
                        client.workspaces.removeMember({
                          organisationId,
                          userId: member.userId,
                          idempotencyKey,
                        }),
                    )
                  }
                >
                  Remove
                </Button>
              )}
            </div>
          </div>
        ))}
        {owner && (
          <Form className="settings-item settings-invite" onSubmit={add}>
            <Input
              type="email"
              required
              aria-label="Email of an existing account"
              placeholder="Email of an existing account"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Select
              aria-label="Member role"
              value={role}
              onValueChange={setRole}
              options={roleOptions}
            />
            <Button type="submit" disabled={command.pending}>
              Add member
            </Button>
          </Form>
        )}
      </SettingsGroup>
      <SettingsGroup title="New workspace">
        <Form
          className="contents"
          onSubmit={(e) => {
            e.preventDefault();
            void command.run(`workspace:${newWorkspace}`, (idempotencyKey) =>
              client.workspaces.create({
                organisationName: newWorkspace,
                idempotencyKey,
              }),
            );
          }}
        >
          <SettingsRow label="Name">
            <Input
              aria-label="New workspace name"
              placeholder="Workspace name"
              value={newWorkspace}
              onChange={(e) => setNewWorkspace(e.target.value)}
              required
              maxLength={100}
            />
            <Button type="submit" disabled={command.pending}>
              Create
            </Button>
          </SettingsRow>
        </Form>
      </SettingsGroup>
    </SettingsPage>
  );
}
