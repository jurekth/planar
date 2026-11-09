import { expect, test } from "bun:test";
import {
  RepositoryNameSchema,
  RepositoryIdSchema,
  canWriteRepository,
  CreateRepositorySchema,
} from "../src";

test("repository names are metadata, and only editor roles can write", () => {
  expect(RepositoryNameSchema.safeParse("../private").success).toBe(false);
  expect(RepositoryNameSchema.safeParse("--upload-pack=command").success).toBe(
    false,
  );
  expect(RepositoryNameSchema.parse(" project-name ")).toBe("project-name");
  const id = crypto.randomUUID();
  expect<string>(RepositoryIdSchema.parse(id.toUpperCase())).toBe(id);
  expect(canWriteRepository("viewer")).toBe(false);
  expect(canWriteRepository("member")).toBe(true);
  expect(canWriteRepository("owner")).toBe(true);
  expect(
    CreateRepositorySchema.safeParse({
      teamId: crypto.randomUUID(),
      name: "repo",
      description: "",
      idempotencyKey: crypto.randomUUID(),
      userId: "other-user",
    }).success,
  ).toBe(false);
});
