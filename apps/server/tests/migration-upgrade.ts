import { strict as assert } from "node:assert";
import { cp, mkdtemp, readFile, rm, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDatabase } from "@newfront/db";
import { migrateDatabase } from "@newfront/db/migrate";
import { UserIdSchema } from "@newfront/domain";
import { WorkspaceRepository } from "../src/features/workspaces/repository";
import { WorkspaceService } from "../src/features/workspaces/service";
import { withEmptyTestDatabase } from "./test-database";

export async function verifyReceiptMigration() {
  await withEmptyTestDatabase(async (url) => {
    const database = createDatabase(url);
    const folder = await mkdtemp(join(tmpdir(), "ayumi-old-migrations-"));
    try {
      const source = new URL(
        "../../../packages/db/src/migrations/",
        import.meta.url,
      );
      // Exercise the checked-in historical migrations, then upgrade their real data.
      const journal = JSON.parse(
        await readFile(new URL("meta/_journal.json", source), "utf8"),
      ) as { entries: { tag: string }[] };
      journal.entries = journal.entries.slice(0, 2);
      await mkdir(join(folder, "meta"));
      await writeFile(
        join(folder, "meta/_journal.json"),
        JSON.stringify(journal),
      );
      for (const entry of journal.entries)
        await cp(
          new URL(`${entry.tag}.sql`, source),
          join(folder, `${entry.tag}.sql`),
        );
      await migrate(database.db, { migrationsFolder: folder });
      const actor = {
        id: UserIdSchema.parse(crypto.randomUUID()),
        name: "Existing user",
        email: "upgrade@example.com",
        image: null,
      };
      const org = crypto.randomUUID(),
        team = crypto.randomUUID(),
        key = crypto.randomUUID();
      await database.pool.query(
        'INSERT INTO "user" (id, name, email, email_verified, created_at, updated_at) VALUES ($1, $2, $3, true, now(), now())',
        [actor.id, actor.name, actor.email],
      );
      await database.pool.query(
        "INSERT INTO organisation (id,name) VALUES ($1,'Existing organisation')",
        [org],
      );
      await database.pool.query(
        "INSERT INTO team (id,organisation_id,name) VALUES ($1,$2,'Existing team')",
        [team, org],
      );
      await database.pool.query(
        "INSERT INTO membership VALUES ($1,$2,'owner')",
        [actor.id, org],
      );
      await database.pool.query(
        "INSERT INTO team_membership VALUES ($1,$2,$3)",
        [actor.id, org, team],
      );
      await database.pool.query(
        "INSERT INTO workspace_creation VALUES ($1,$2,'Existing organisation','Existing team',$3,$4)",
        [actor.id, key, org, team],
      );
      await migrateDatabase(database.db);
      const service = new WorkspaceService(
        new WorkspaceRepository(database.db),
      );
      const result = await service.create(actor, {
        idempotencyKey: key,
        organisationName: "Existing organisation",
        teamName: "Existing team",
      });
      assert.equal(result.organisation.id, org);
      assert.equal(result.teams[0]?.id, team);
      assert.equal(
        (await database.pool.query("SELECT count(*) FROM organisation")).rows[0]
          .count,
        "1",
      );
      assert.equal(
        (await database.pool.query("SELECT count(*) FROM command_receipt"))
          .rows[0].count,
        "1",
      );
      assert.equal(
        (
          await database.pool.query(
            "SELECT to_regclass('workspace_creation') AS old_table",
          )
        ).rows[0].old_table,
        null,
      );
      await assert.rejects(
        service.create(actor, {
          idempotencyKey: key,
          organisationName: "Different",
          teamName: "Existing team",
        }),
        { code: "CONFLICT" },
      );
      console.log(
        "Historical workspace receipts survive repository migration and replay",
      );
    } finally {
      await database.close();
      await rm(folder, { recursive: true, force: true });
    }
  });
}
