import { expect, test } from "bun:test";
import {
  CreateWorkspaceSchema,
  OrganisationIdSchema,
  UserIdSchema,
} from "@newfront/domain";
import { bootstrapSchema, workspaceSchema } from "../src";

test("onboarding accepts only names and a retry key, never a caller-supplied identity", () => {
  const request = {
    organisationName: "  Ayumi  ",
    teamName: " Engineering ",
    idempotencyKey: crypto.randomUUID(),
  };
  expect(CreateWorkspaceSchema.parse(request).organisationName).toBe("Ayumi");
  expect(
    CreateWorkspaceSchema.safeParse({ ...request, userId: "other-user" })
      .success,
  ).toBe(false);
  expect(
    CreateWorkspaceSchema.safeParse({ ...request, teamName: " " }).success,
  ).toBe(false);
  expect(
    CreateWorkspaceSchema.safeParse({ ...request, idempotencyKey: "retry" })
      .success,
  ).toBe(false);
  expect(
    CreateWorkspaceSchema.safeParse({
      ...request,
      organisationName: "x".repeat(101),
    }).success,
  ).toBe(false);
});
test("bootstrap and workspace contracts require explicit scoped identity and membership data", () => {
  const identity = {
    id: UserIdSchema.parse("user-id"),
    name: "Ada",
    email: "ada@example.com",
    image: null,
  };
  expect(bootstrapSchema.safeParse({ identity, memberships: [] }).success).toBe(
    true,
  );
  expect(bootstrapSchema.safeParse({ memberships: [] }).success).toBe(false);
  expect(
    workspaceSchema.safeParse({
      organisation: {
        id: OrganisationIdSchema.parse(crypto.randomUUID()),
        name: "Ayumi",
      },
      role: "admin",
      teams: [],
    }).success,
  ).toBe(false);
});
