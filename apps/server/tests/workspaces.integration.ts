import {
  GitStorageClient,
  GitReadError,
  GitStorageError,
  type GitStorage,
} from "@newfront/git";
import { StorageNodeIdSchema } from "@newfront/domain";
import { RepositoryService } from "../src/features/repositories/service";
import { RepositoryRepository } from "../src/features/repositories/repository";
import { createServices } from "../src/services";
import { afterAll, expect, test } from "bun:test";
import { createDatabase } from "@newfront/db";
import { createAuth } from "@newfront/auth";
import { UserIdSchema } from "@newfront/domain";
import { bootstrapSchema, workspaceSchema } from "@newfront/api";
import { createORPCClient, ORPCError } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { eq, is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import * as authTables from "@newfront/db/schema/auth";
import * as workspaceTables from "@newfront/db/schema/workspace";
import * as commandTables from "@newfront/db/schema/commands";
import * as repositoryTables from "@newfront/db/schema/repository";
import { membership } from "@newfront/db/schema/workspace";
import { createApp } from "../src/app";
import { type Actor } from "../src/features/workspaces";
import type { AppRouterClient } from "../src/implement";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CommitIdSchema } from "@newfront/domain";

const url = process.env.AYUMI_INTEGRATION_DATABASE_URL;
if (!url)
  throw new Error("Run integration tests through bun run test:integration");
const database = createDatabase(url);
afterAll(() => database.close());
const storage = new GitStorageClient(
  process.env.GIT_STORAGE_URL!,
  process.env.GIT_STORAGE_TOKEN!,
  StorageNodeIdSchema.parse(process.env.GIT_STORAGE_NODE_ID),
);
const services = createServices(database.db, storage);
const service = services.workspaces;
const origin = "http://localhost:5173";
const auth = createAuth(database.db, {
  baseURL: "http://localhost:3000",
  secret: "integration-only-secret-32-characters-long",
  trustedOrigins: [origin],
});
const app = createApp({ auth, services, allowedOrigins: [origin] });
const input = () => ({
  idempotencyKey: crypto.randomUUID(),
  organisationName: "Ayumi",
  teamName: "Engineering",
});

async function account() {
  const email = `${crypto.randomUUID()}@example.com`;
  const response = await app.request(
    "http://localhost:3000/api/auth/sign-up/email",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({
        name: "Ada",
        email,
        password: "correct-horse-test-password",
      }),
    },
  );
  expect(response.status).toBe(200);
  const body = (await response.json()) as {
    user: { id: string; name: string; email: string };
  };
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(";", 1)[0])
    .join("; ");
  expect(cookie).toContain("better-auth.session_token=");
  const actor: Actor = {
    ...body.user,
    id: UserIdSchema.parse(body.user.id),
    image: null,
  };
  return { actor, cookie, email };
}
function client(
  cookie = "",
  requestOrigin: string | null = origin,
): AppRouterClient {
  return createORPCClient(
    new RPCLink({
      url: "http://localhost:3000/rpc",
      fetch: async (request, init) => {
        const headers = new Headers(request.headers);
        if (cookie) headers.set("cookie", cookie);
        if (requestOrigin) headers.set("Origin", requestOrigin);
        return app.fetch(new Request(request, { ...init, headers }));
      },
    }),
  );
}
async function counts() {
  const result = await database.pool.query<{
    organisations: string;
    requests: string;
    audits: string;
    events: string;
  }>(
    `SELECT (SELECT count(*) FROM organisation) organisations, (SELECT count(*) FROM command_receipt WHERE operation = 'workspace.create') requests, (SELECT count(*) FROM audit_event) audits, (SELECT count(*) FROM outbox_event) events`,
  );
  return result.rows[0];
}

test("signed-out requests cannot reach product procedures or service methods", async () => {
  await expect(client().workspaces.bootstrap()).rejects.toMatchObject({
    code: "UNAUTHORIZED",
  });
  await expect(client().workspaces.create(input())).rejects.toMatchObject({
    code: "UNAUTHORIZED",
  });
  await expect(service.bootstrap(null)).rejects.toMatchObject({
    code: "UNAUTHORIZED",
  });
  await expect(service.create(null, input())).rejects.toMatchObject({
    code: "UNAUTHORIZED",
  });
});

test("sign-up establishes a session, bootstrap identity, password hashing and logout revocation", async () => {
  const user = await account();
  const before = await client(user.cookie).workspaces.bootstrap();
  expect(bootstrapSchema.safeParse(before).success).toBe(true);
  expect(before.identity.id).toBe(user.actor.id);
  expect(before.memberships).toEqual([]);
  const stored = await database.pool.query<{ password: string }>(
    "SELECT password FROM account WHERE user_id = $1",
    [user.actor.id],
  );
  expect(stored.rows[0]?.password).not.toBe("correct-horse-test-password");
  expect(stored.rows[0]?.password).toBeTruthy();
  const logout = await app.request("http://localhost:3000/api/auth/sign-out", {
    method: "POST",
    headers: {
      cookie: user.cookie,
      Origin: origin,
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  expect(logout.status).toBe(200);
  await expect(
    client(user.cookie).workspaces.bootstrap(),
  ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  const login = await app.request(
    "http://localhost:3000/api/auth/sign-in/email",
    {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: user.email,
        password: "correct-horse-test-password",
      }),
    },
  );
  expect(login.status).toBe(200);
  const cookie = login.headers
    .getSetCookie()
    .map((value) => value.split(";", 1)[0])
    .join("; ");
  expect((await client(cookie).workspaces.bootstrap()).identity.id).toBe(
    user.actor.id,
  );
});

test("memberships and team lists are scoped; another tenant cannot be selected", async () => {
  const a = await account(),
    b = await account();
  const request = input();
  const aWorkspace = await client(a.cookie).workspaces.create(request);
  const bWorkspace = await client(b.cookie).workspaces.create(request);
  expect(workspaceSchema.safeParse(aWorkspace).success).toBe(true);
  expect(aWorkspace.role).toBe("owner");
  expect(aWorkspace.teams).toHaveLength(1);
  expect(aWorkspace.organisation.id).not.toBe(bWorkspace.organisation.id);
  expect((await client(a.cookie).workspaces.bootstrap()).memberships).toEqual([
    aWorkspace,
  ]);
  expect((await client(b.cookie).workspaces.bootstrap()).memberships).toEqual([
    bWorkspace,
  ]);
  await expect(
    client(b.cookie).workspaces.get({
      organisationId: aWorkspace.organisation.id,
    }),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(
    service.get(b.actor, aWorkspace.organisation.id),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  // The database rejects an accidental cross-tenant team assignment as well.
  const bTeam = bWorkspace.teams[0];
  if (!bTeam) throw new Error("Created team missing");
  await expect(
    database.pool.query(
      "INSERT INTO team_membership(user_id, organisation_id, team_id) VALUES ($1, $2, $3)",
      [a.actor.id, aWorkspace.organisation.id, bTeam.id],
    ),
  ).rejects.toMatchObject({ code: "23503" });
});

test("concurrent duplicate requests create one workspace and one audit/outbox pair", async () => {
  const { actor } = await account();
  const request = input();
  const before = await counts();
  const results = await Promise.all(
    Array.from({ length: 12 }, () => service.create(actor, request)),
  );
  expect(new Set(results.map((result) => result.organisation.id)).size).toBe(1);
  const after = await counts();
  if (!before || !after) throw new Error("Missing counts");
  for (const key of ["organisations", "requests", "audits", "events"] as const)
    expect(Number(after[key]) - Number(before[key])).toBe(1);
  await expect(
    service.create(actor, { ...request, teamName: "Different intent" }),
  ).rejects.toMatchObject({ code: "CONFLICT" });
  expect(await counts()).toEqual(after);
});

test("different concurrent onboarding keys cannot create two initial workspaces", async () => {
  const { actor } = await account();
  const results = await Promise.allSettled([
    service.create(actor, input()),
    service.create(actor, input()),
  ]);
  expect(
    results.filter((result) => result.status === "fulfilled"),
  ).toHaveLength(1);
  const rejected = results.find((result) => result.status === "rejected");
  expect(rejected?.status === "rejected" && rejected.reason).toMatchObject({
    code: "CONFLICT",
  });
});

test("a retry after membership revocation cannot recover tenant access", async () => {
  const { actor, cookie } = await account();
  const request = input();
  await service.create(actor, request);
  await database.db.delete(membership).where(eq(membership.userId, actor.id));
  expect((await client(cookie).workspaces.bootstrap()).memberships).toEqual([]);
  await expect(service.create(actor, request)).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
});

test("outbox write failure rolls back product state, retry record and audit", async () => {
  const { actor } = await account();
  const request = input();
  const before = await counts();
  await database.pool.query(
    `CREATE FUNCTION reject_outbox() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected failure'; END $$; CREATE TRIGGER reject_outbox BEFORE INSERT ON outbox_event FOR EACH ROW EXECUTE FUNCTION reject_outbox()`,
  );
  try {
    await expect(service.create(actor, request)).rejects.toThrow();
  } finally {
    await database.pool.query(
      "DROP TRIGGER reject_outbox ON outbox_event; DROP FUNCTION reject_outbox()",
    );
  }
  expect(await counts()).toEqual(before);
  expect((await service.bootstrap(actor)).memberships).toEqual([]);
  expect((await service.create(actor, request)).teams).toHaveLength(1);
});

test("hostile and absent origins cannot submit cookie-authenticated commands", async () => {
  const { cookie } = await account();
  for (const requestOrigin of [null, "http://hostile.example"]) {
    await expect(
      client(cookie, requestOrigin).workspaces.create(input()),
    ).rejects.toBeInstanceOf(ORPCError);
  }
  const response = await app.request(
    "http://localhost:3000/rpc/workspaces/create",
    {
      method: "POST",
      headers: {
        cookie,
        Origin: "http://hostile.example",
        "Content-Type": "application/json",
      },
      body: "{}",
    },
  );
  expect(response.status).toBe(403);
  expect(response.headers.get("access-control-allow-origin")).toBeNull();
});

test("GET cannot execute a product command, even with a valid session", async () => {
  const { cookie } = await account();
  const before = await counts();
  const data = encodeURIComponent(JSON.stringify({ json: input() }));
  const response = await app.request(
    `http://localhost:3000/rpc/workspaces/create?data=${data}`,
    { headers: { cookie } },
  );
  expect(response.status).toBe(405);
  expect(await counts()).toEqual(before);
});

test("HTTPS auth emits Secure, HttpOnly, SameSite=Lax session cookies", async () => {
  const secure = createAuth(database.db, {
    baseURL: "https://api.ayumi.example",
    secret: "integration-only-secret-32-characters-long",
    trustedOrigins: ["https://ayumi.example"],
  });
  const response = await secure.handler(
    new Request("https://api.ayumi.example/api/auth/sign-up/email", {
      method: "POST",
      headers: {
        Origin: "https://ayumi.example",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "Ada",
        email: `${crypto.randomUUID()}@example.com`,
        password: "secure-test-password",
      }),
    }),
  );
  expect(response.status).toBe(200);
  const cookies = response.headers.getSetCookie().join("; ");
  expect(cookies).toContain("__Secure-better-auth.session_token=");
  expect(cookies).toContain("Secure");
  expect(cookies).toContain("HttpOnly");
  expect(cookies).toContain("SameSite=Lax");
});

test("audit and pending outbox reference the committed workspace and authenticated actor", async () => {
  const { actor } = await account();
  const workspace = await service.create(actor, input());
  const createdTeam = workspace.teams[0];
  if (!createdTeam) throw new Error("Created team missing");
  const events = await database.pool.query<{
    actor_id: string;
    kind: string;
    organisation_id: string;
    payload: { organisationId: string; teamId: string };
    delivered_at: Date | null;
  }>(
    `SELECT a.actor_id, a.kind, a.organisation_id, a.payload, o.delivered_at FROM audit_event a JOIN outbox_event o ON a.id = o.id AND a.organisation_id = o.organisation_id AND a.payload = o.payload AND a.kind = o.kind WHERE a.organisation_id = $1`,
    [workspace.organisation.id],
  );
  expect(events.rows).toEqual([
    {
      actor_id: actor.id,
      kind: "workspace.created",
      organisation_id: workspace.organisation.id,
      payload: {
        organisationId: workspace.organisation.id,
        teamId: createdTeam.id,
      },
      delivered_at: null,
    },
  ]);
});

test("fresh migrations agree with declared columns and tenant foreign keys", async () => {
  const tables = Object.values({
    ...authTables,
    ...workspaceTables,
    ...commandTables,
    ...repositoryTables,
  }).filter((value) => is(value, PgTable));
  for (const table of tables) {
    const config = getTableConfig(table);
    const actual = await database.pool.query<{
      column_name: string;
      data_type: string;
      is_nullable: string;
    }>(
      "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY column_name",
      [config.name],
    );
    expect(
      actual.rows.map((column) => ({
        name: column.column_name,
        type: column.data_type.replace(
          "timestamp without time zone",
          "timestamp",
        ),
        notNull: column.is_nullable === "NO",
      })),
    ).toEqual(
      config.columns
        .map((column) => ({
          name: column.name,
          type: column.getSQLType(),
          notNull: column.notNull,
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    );
    const constraints = await database.pool.query<{ conname: string }>(
      "SELECT c.conname FROM pg_constraint c JOIN pg_class t ON c.conrelid = t.oid JOIN pg_namespace n ON t.relnamespace = n.oid WHERE n.nspname = 'public' AND t.relname = $1 AND c.contype = 'f' ORDER BY c.conname",
      [config.name],
    );
    expect(constraints.rows.map((row) => row.conname)).toEqual(
      config.foreignKeys.map((fk) => fk.getName()).sort(),
    );
  }
});

test("a session-store failure stays a server error rather than becoming signed-out", async () => {
  const { cookie } = await account();
  await database.pool.query(
    'ALTER TABLE "session" RENAME TO session_unavailable',
  );
  try {
    await expect(client(cookie).workspaces.bootstrap()).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
  } finally {
    await database.pool.query(
      'ALTER TABLE session_unavailable RENAME TO "session"',
    );
  }
  expect(
    (await client(cookie).workspaces.bootstrap()).identity.email,
  ).toBeTruthy();
});

async function repositoryWorkspace() {
  const user = await account();
  const workspace = await service.create(user.actor, input());
  const team = workspace.teams[0]!;
  const request = {
    teamId: team.id,
    name: "project",
    description: "Private code",
    idempotencyKey: crypto.randomUUID(),
  };
  return { ...user, workspace, team, request };
}
async function repositoryEvents(repoId: string) {
  return (
    await database.pool.query<{ kind: string }>(
      "SELECT a.kind FROM audit_event a JOIN outbox_event o ON a.id = o.id AND a.payload = o.payload WHERE a.payload->>'repoId' = $1 ORDER BY a.kind",
      [repoId],
    )
  ).rows.map((row) => row.kind);
}
test("repository creation is authenticated, durable and idempotent under concurrency", async () => {
  const { actor, cookie, workspace, request } = await repositoryWorkspace();
  await expect(client().repositories.create(request)).rejects.toMatchObject({
    code: "UNAUTHORIZED",
  });
  const results = await Promise.all(
    Array.from({ length: 8 }, () =>
      client(cookie).repositories.create(request),
    ),
  );
  const repo = results[0]!;
  expect(repo.status).toBe("ready");
  expect(repo.defaultBranch).toBe("main");
  await expect(
    client().repositories.read({ repoId: repo.id, query: { kind: "summary" } }),
  ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  expect(
    await client(cookie).repositories.read({
      repoId: repo.id,
      query: { kind: "summary" },
    }),
  ).toEqual({
    identityId: actor.id,
    result: { kind: "summary", branches: [] },
  });
  expect(new Set(results.map((row) => row.id)).size).toBe(1);
  expect(await client(cookie).repositories.get({ repoId: repo.id })).toEqual(
    repo,
  );
  expect(
    await client(cookie).repositories.list({
      organisationId: workspace.organisation.id,
    }),
  ).toEqual({ identityId: actor.id, items: [repo] });
  expect(await repositoryEvents(repo.id)).toEqual([
    "repository.ready",
    "repository.requested",
  ]);
  expect(
    (
      await database.pool.query(
        "SELECT * FROM command_receipt WHERE user_id = $1 AND operation = 'repository.create'",
        [actor.id],
      )
    ).rowCount,
  ).toBe(1);
  await expect(
    client(cookie).repositories.create({
      ...request,
      description: "Different intent",
    }),
  ).rejects.toMatchObject({ code: "CONFLICT" });
  await expect(
    client(cookie).repositories.create({
      ...request,
      idempotencyKey: crypto.randomUUID(),
    }),
  ).rejects.toMatchObject({ code: "CONFLICT" });
});
test("repository template initialisation is authorised, concurrent and durable", async () => {
  const a = await repositoryWorkspace(),
    b = await repositoryWorkspace();
  const repo = await services.repositories.create(a.actor, a.request);
  expect(repo.initialization).toEqual({ status: "empty" });
  await expect(
    client().repositories.initialize({ repoId: repo.id }),
  ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  await expect(
    client(b.cookie).repositories.initialize({ repoId: repo.id }),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await database.pool.query(
    "UPDATE membership SET role = 'viewer' WHERE user_id = $1",
    [a.actor.id],
  );
  await expect(
    client(a.cookie).repositories.initialize({ repoId: repo.id }),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await database.pool.query(
    "UPDATE membership SET role = 'owner' WHERE user_id = $1",
    [a.actor.id],
  );
  const initialized = await Promise.all(
    Array.from({ length: 8 }, () =>
      client(a.cookie).repositories.initialize({ repoId: repo.id }),
    ),
  );
  expect(
    new Set(initialized.map((value) => JSON.stringify(value.initialization)))
      .size,
  ).toBe(1);
  const result = initialized[0]!;
  expect(result.initialization.status).toBe("applied");
  if (result.initialization.status !== "applied")
    throw new Error("Repository did not initialise");
  expect(await client(a.cookie).repositories.get({ repoId: repo.id })).toEqual(
    result,
  );
  expect(
    (
      await client(a.cookie).repositories.read({
        repoId: repo.id,
        query: {
          kind: "file",
          commitId: result.initialization.commitId,
          path: "package.json",
        },
      })
    ).result,
  ).toMatchObject({
    content: {
      kind: "text",
      text: expect.stringContaining('"check": "bun test"'),
    },
  });
  const events = await repositoryEvents(repo.id);
  expect(
    events.filter((kind) => kind === "repository.initialization.requested"),
  ).toHaveLength(1);
  expect(
    events.filter((kind) => kind === "repository.initialized"),
  ).toHaveLength(1);
  expect(
    (
      await database.pool.query(
        "SELECT * FROM repository_initialization WHERE repo_id = $1",
        [repo.id],
      )
    ).rowCount,
  ).toBe(1);
  await database.pool.query("DELETE FROM team_membership WHERE user_id = $1", [
    a.actor.id,
  ]);
  await expect(
    client(a.cookie).repositories.initialize({ repoId: repo.id }),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("initialisation recovers a lost acknowledgement with the committed operation ID", async () => {
  const { actor, request } = await repositoryWorkspace();
  const repo = await services.repositories.create(actor, request);
  let lost = true;
  const operations: string[] = [];
  const adapter: GitStorage = {
    nodeId: storage.nodeId,
    readRepository: storage.readRepository.bind(storage),
    ensureRepository: storage.ensureRepository.bind(storage),
    async initializeRepository(input) {
      operations.push(input.operationId);
      const result = await storage.initializeRepository(input);
      if (lost) {
        lost = false;
        throw new GitStorageError("Injected lost acknowledgement");
      }
      return result;
    },
  };
  const service = new RepositoryService(
    new RepositoryRepository(database.db),
    adapter,
  );
  await expect(service.initialize(actor, repo.id)).rejects.toMatchObject({
    code: "STORAGE_UNAVAILABLE",
  });
  expect(
    (await services.repositories.get(actor, repo.id)).initialization.status,
  ).toBe("pending");
  const recovered = await services.repositories.initialize(actor, repo.id);
  expect(recovered.initialization.status).toBe("applied");
  if (recovered.initialization.status !== "applied")
    throw new Error("Repository did not recover");
  expect(operations).toEqual([recovered.initialization.operationId]);
  expect(
    (await repositoryEvents(repo.id)).filter(
      (kind) => kind === "repository.initialized",
    ),
  ).toHaveLength(1);
});

test("initialisation completion rolls back with its outbox event and recovers from the Git receipt", async () => {
  const { actor, request } = await repositoryWorkspace();
  const repo = await services.repositories.create(actor, request);
  await database.pool.query(
    `CREATE FUNCTION reject_initialized() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.kind = 'repository.initialized' THEN RAISE EXCEPTION 'injected failure'; END IF; RETURN NEW; END $$; CREATE TRIGGER reject_initialized BEFORE INSERT ON outbox_event FOR EACH ROW EXECUTE FUNCTION reject_initialized()`,
  );
  try {
    await expect(
      services.repositories.initialize(actor, repo.id),
    ).rejects.toThrow();
  } finally {
    await database.pool.query(
      "DROP TRIGGER reject_initialized ON outbox_event; DROP FUNCTION reject_initialized()",
    );
  }
  expect(
    (await services.repositories.get(actor, repo.id)).initialization.status,
  ).toBe("pending");
  expect(
    (await repositoryEvents(repo.id)).filter(
      (kind) => kind === "repository.initialized",
    ),
  ).toHaveLength(0);
  const recovered = await services.repositories.initialize(actor, repo.id);
  expect(recovered.initialization.status).toBe("applied");
  expect(
    (await repositoryEvents(repo.id)).filter(
      (kind) => kind === "repository.initialized",
    ),
  ).toHaveLength(1);
});

test("revocation after initialisation authorisation blocks publication and new dispatch", async () => {
  const { actor, team, workspace, request } = await repositoryWorkspace();
  const repo = await services.repositories.create(actor, request);
  let dispatches = 0;
  const adapter: GitStorage = {
    nodeId: storage.nodeId,
    ensureRepository: storage.ensureRepository.bind(storage),
    readRepository: storage.readRepository.bind(storage),
    async initializeRepository(input) {
      dispatches++;
      const result = await storage.initializeRepository(input);
      await database.pool.query(
        "DELETE FROM team_membership WHERE user_id = $1",
        [actor.id],
      );
      return result;
    },
  };
  const service = new RepositoryService(
    new RepositoryRepository(database.db),
    adapter,
  );
  await expect(service.initialize(actor, repo.id)).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  await expect(service.initialize(actor, repo.id)).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  expect(dispatches).toBe(1);
  expect(
    (
      await database.pool.query(
        "SELECT status FROM repository_initialization WHERE repo_id = $1",
        [repo.id],
      )
    ).rows,
  ).toEqual([{ status: "pending" }]);
  await database.pool.query(
    "INSERT INTO team_membership (user_id, organisation_id, team_id) VALUES ($1,$2,$3)",
    [actor.id, workspace.organisation.id, team.id],
  );
  expect(
    (await services.repositories.initialize(actor, repo.id)).initialization
      .status,
  ).toBe("applied");
});

test("repository reads expose reachable snapshots and recheck membership", async () => {
  const { actor, cookie, request } = await repositoryWorkspace();
  const repo = await services.repositories.create(actor, request);
  const root = process.env.AYUMI_INTEGRATION_STORAGE_ROOT;
  if (!root) throw new Error("Integration storage root is required");
  const worktree = await mkdtemp(join(tmpdir(), "ayumi-read-fixture-"));
  const exec = promisify(execFile);
  const git = (args: string[]) =>
    exec("git", ["-c", "core.hooksPath=/dev/null", ...args], {
      cwd: worktree,
      env: {
        PATH: process.env.PATH,
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_AUTHOR_NAME: "Reader test",
        GIT_AUTHOR_EMAIL: "reader@example.com",
        GIT_COMMITTER_NAME: "Reader test",
        GIT_COMMITTER_EMAIL: "reader@example.com",
        AYUMI_GIT_WRITE_SCOPE: "initialise",
      },
    });
  try {
    // Test fixture import only. This does not establish HTTPS push acceptance.
    await git(["init", "--initial-branch=main"]);
    await writeFile(join(worktree, "README.md"), "# Persisted repository\n");
    await git(["add", "README.md"]);
    await git(["commit", "-m", "Seed repository"]);
    const commitId = CommitIdSchema.parse(
      (await git(["rev-parse", "HEAD"])).stdout.trim(),
    );
    await git([
      "push",
      join(root, repo.id.slice(0, 2), `${repo.id}.git`),
      "HEAD:refs/heads/main",
    ]);
    const read = (
      query: Parameters<AppRouterClient["repositories"]["read"]>[0]["query"],
    ) => client(cookie).repositories.read({ repoId: repo.id, query });
    expect((await read({ kind: "summary" })).result).toEqual({
      kind: "summary",
      branches: [{ name: "main", commitId }],
    });
    expect(
      (await read({ kind: "tree", commitId, path: "" })).result,
    ).toMatchObject({
      kind: "tree",
      entries: [{ name: "README.md", kind: "file" }],
    });
    expect(
      (await read({ kind: "file", commitId, path: "README.md" })).result,
    ).toMatchObject({
      kind: "file",
      content: { kind: "text", text: "# Persisted repository\n" },
    });
    expect(
      (await read({ kind: "history", commitId, offset: 0 })).result,
    ).toMatchObject({
      kind: "history",
      commits: [{ id: commitId, subject: "Seed repository" }],
      hasMore: false,
    });
    expect((await read({ kind: "commit", commitId })).result).toMatchObject({
      kind: "commit",
      commit: { id: commitId },
      patch: expect.stringContaining("+# Persisted repository"),
    });
    await expect(
      read({ kind: "file", commitId, path: "missing" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await database.pool.query(
      "DELETE FROM team_membership WHERE user_id = $1",
      [actor.id],
    );
    await expect(read({ kind: "summary" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  } finally {
    await rm(worktree, { recursive: true, force: true });
  }
});
test("repository reads reject unavailable placement and preserve explicit storage failures", async () => {
  const { actor, request } = await repositoryWorkspace();
  let reads = 0;
  let failure: Error = new GitStorageError();
  const adapter: GitStorage = {
    nodeId: storage.nodeId,
    initializeRepository: storage.initializeRepository.bind(storage),
    ensureRepository: async () => {
      throw new GitStorageError();
    },
    readRepository: async () => {
      reads++;
      throw failure;
    },
  };
  const repositories = new RepositoryRepository(database.db);
  const service = new RepositoryService(repositories, adapter);
  await expect(service.create(actor, request)).rejects.toMatchObject({
    code: "STORAGE_UNAVAILABLE",
  });
  const pending = (
    await service.list(
      actor,
      (await repositories.access(actor.id, request.teamId)).organisationId,
    )
  ).items[0]!;
  await expect(
    service.read(actor, pending.id, { kind: "summary" }),
  ).rejects.toMatchObject({ code: "STORAGE_UNAVAILABLE" });
  expect(reads).toBe(0);
  await services.repositories.retrySetup(actor, pending.id);
  const misplaced = new RepositoryService(repositories, {
    ...adapter,
    nodeId: StorageNodeIdSchema.parse(crypto.randomUUID()),
  });
  await expect(
    misplaced.read(actor, pending.id, { kind: "summary" }),
  ).rejects.toMatchObject({ code: "STORAGE_UNAVAILABLE" });
  expect(reads).toBe(0);
  await expect(
    service.read(actor, pending.id, { kind: "summary" }),
  ).rejects.toMatchObject({ code: "STORAGE_UNAVAILABLE" });
  for (const code of [
    "NOT_FOUND",
    "LIMIT_EXCEEDED",
    "UNSUPPORTED_CONTENT",
  ] as const) {
    failure = new GitReadError(code);
    await expect(
      service.read(actor, pending.id, { kind: "summary" }),
    ).rejects.toMatchObject({ code });
  }
  failure = new Error("Unexpected adapter defect");
  await expect(
    service.read(actor, pending.id, { kind: "summary" }),
  ).rejects.toBe(failure);
});
test("repository permissions enforce tenant, team and viewer boundaries", async () => {
  const a = await repositoryWorkspace(),
    b = await repositoryWorkspace();
  const repo = await services.repositories.create(a.actor, a.request);
  await expect(
    client(b.cookie).repositories.read({
      repoId: repo.id,
      query: { kind: "summary" },
    }),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(
    client(b.cookie).repositories.get({ repoId: repo.id }),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(
    client(b.cookie).repositories.list({
      organisationId: a.workspace.organisation.id,
    }),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(
    client(b.cookie).repositories.create(a.request),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await database.pool.query(
    "UPDATE membership SET role = 'viewer' WHERE user_id = $1",
    [a.actor.id],
  );
  expect(
    (await client(a.cookie).repositories.get({ repoId: repo.id })).id,
  ).toBe(repo.id);
  await expect(
    client(a.cookie).repositories.create({ ...a.request, name: "forbidden" }),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(
    client(a.cookie).repositories.retrySetup({ repoId: repo.id }),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await database.pool.query("DELETE FROM team_membership WHERE user_id = $1", [
    a.actor.id,
  ]);
  expect(
    (await services.repositories.list(a.actor, a.workspace.organisation.id))
      .items,
  ).toEqual([]);
  await expect(
    services.repositories.get(a.actor, repo.id),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(
    services.repositories.list(a.actor, a.workspace.organisation.id, a.team.id),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
});
test("lost storage acknowledgement leaves a durable request recoverable by the same immutable ID", async () => {
  const { actor, workspace, request } = await repositoryWorkspace();
  const ensured: string[] = [];
  const interrupted: GitStorage = {
    nodeId: storage.nodeId,
    initializeRepository: storage.initializeRepository.bind(storage),
    readRepository: storage.readRepository.bind(storage),
    async ensureRepository(id) {
      ensured.push(id);
      await storage.ensureRepository(id);
      throw new GitStorageError("Injected lost acknowledgement");
    },
  };
  const failing = new RepositoryService(
    new RepositoryRepository(database.db),
    interrupted,
  );
  await expect(failing.create(actor, request)).rejects.toMatchObject({
    code: "STORAGE_UNAVAILABLE",
  });
  const pending = (
    await services.repositories.list(actor, workspace.organisation.id)
  ).items[0]!;
  expect(pending.status).toBe("provisioning");
  expect(ensured).toEqual([pending.id]);
  expect(await repositoryEvents(pending.id)).toEqual(["repository.requested"]);
  const recovered = await services.repositories.create(actor, request);
  expect(recovered.id).toBe(pending.id);
  expect(recovered.status).toBe("ready");
  // Ready receipts describe published state and do not depend on node liveness.
  expect(await failing.create(actor, request)).toEqual(recovered);
  expect(ensured).toEqual([pending.id]);
  expect(await repositoryEvents(pending.id)).toEqual([
    "repository.ready",
    "repository.requested",
  ]);
});
test("readiness publication rolls back with its outbox event and can be retried", async () => {
  const { actor, workspace, request } = await repositoryWorkspace();
  await database.pool.query(
    `CREATE FUNCTION reject_ready() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.kind = 'repository.ready' THEN RAISE EXCEPTION 'injected failure'; END IF; RETURN NEW; END $$; CREATE TRIGGER reject_ready BEFORE INSERT ON outbox_event FOR EACH ROW EXECUTE FUNCTION reject_ready()`,
  );
  try {
    await expect(
      services.repositories.create(actor, request),
    ).rejects.toThrow();
  } finally {
    await database.pool.query(
      "DROP TRIGGER reject_ready ON outbox_event; DROP FUNCTION reject_ready()",
    );
  }
  const pending = (
    await services.repositories.list(actor, workspace.organisation.id)
  ).items[0]!;
  expect(pending.status).toBe("provisioning");
  expect(await repositoryEvents(pending.id)).toEqual(["repository.requested"]);
  expect(
    (await services.repositories.retrySetup(actor, pending.id)).status,
  ).toBe("ready");
  expect(await repositoryEvents(pending.id)).toEqual([
    "repository.ready",
    "repository.requested",
  ]);
});
test("membership revoked during storage provisioning prevents publication and replay", async () => {
  const { actor, workspace, request } = await repositoryWorkspace();
  let entered!: () => void, resume!: () => void;
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const release = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const delayed: GitStorage = {
    nodeId: storage.nodeId,
    initializeRepository: storage.initializeRepository.bind(storage),
    readRepository: storage.readRepository.bind(storage),
    async ensureRepository(id) {
      const result = await storage.ensureRepository(id);
      entered();
      await release;
      return result;
    },
  };
  const delayedService = new RepositoryService(
    new RepositoryRepository(database.db),
    delayed,
  );
  const result = delayedService.create(actor, request);
  await started;
  try {
    await database.pool.query("DELETE FROM membership WHERE user_id = $1", [
      actor.id,
    ]);
  } finally {
    resume();
  }
  await expect(result).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(
    services.repositories.create(actor, request),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  const state = await database.pool.query(
    "SELECT status FROM repository WHERE organisation_id = $1",
    [workspace.organisation.id],
  );
  expect(state.rows).toEqual([{ status: "provisioning" }]);
});
