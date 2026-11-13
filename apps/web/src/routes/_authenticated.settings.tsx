import { Form } from "@newfront/ui/components/primitives";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Select } from "@newfront/ui/components/select";
import { MembershipRoleSchema } from "@newfront/domain";
import { ViewHeader } from "@/components/view-layout";
import { QueryFailure } from "@/components/page-state";
import { useProductWorkspace } from "@/features/workspace";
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
  return (
    <section>
      <ViewHeader title="Workspace settings" subtitle={workspace.role} />
      <div className="product-content product-settings">
        <section className="product-panel">
          <h2>Workspace</h2>
          <Form
            className="product-form"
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
            <label>
              Name
              <Input
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!owner}
              />
            </label>
            {owner && (
              <Button type="submit" disabled={command.pending}>
                Save name
              </Button>
            )}
          </Form>
        </section>
        <section className="product-panel">
          <h2>Members</h2>
          <p>
            Every member can access all work and sources in this workspace. Use
            a separate workspace for a separate access boundary. Owners
            administer membership and policies; members edit issues and
            automation; viewers have read access.
          </p>
          {members.isError && (
            <QueryFailure
              error={members.error}
              onRetry={() => void members.refetch()}
            />
          )}
          {members.data?.map((member) => (
            <div className="member-row" key={member.userId}>
              <span>
                <strong>
                  {member.name}
                  {member.userId === identity.id ? " (you)" : ""}
                </strong>
                <small>{member.email}</small>
              </span>
              <span>{member.role}</span>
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
          ))}
          {owner && (
            <Form className="product-form" onSubmit={add}>
              <h3>Add a member or change a role</h3>
              <p className="product-note">
                Enter the email of an existing Ayumi account. This grants access
                immediately to all work and sources in this workspace.
              </p>
              <label>
                Email
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label>
                Role
                <Select
                  aria-label="Member role"
                  value={role}
                  onValueChange={setRole}
                  options={[
                    { value: "viewer", label: "Viewer" },
                    { value: "member", label: "Member" },
                    { value: "owner", label: "Owner" },
                  ]}
                />
              </label>
              <Button type="submit" disabled={command.pending}>
                Grant workspace access
              </Button>
            </Form>
          )}
        </section>
        <CommandError error={command.error} />
        <section className="product-panel">
          <h2>Create another workspace</h2>
          <Form
            className="product-form"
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
            <label>
              Name
              <Input
                value={newWorkspace}
                onChange={(e) => setNewWorkspace(e.target.value)}
                required
                maxLength={100}
              />
            </label>
            <Button type="submit" disabled={command.pending}>
              Create workspace
            </Button>
          </Form>
        </section>
      </div>
    </section>
  );
}
