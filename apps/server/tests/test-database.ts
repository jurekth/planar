import { createDatabase } from "@newfront/db";
import { migrateDatabase } from "@newfront/db/migrate";

export async function withEmptyTestDatabase(
  run: (url: string) => Promise<void>,
) {
  const adminUrl = process.env.TEST_DATABASE_URL;
  if (!adminUrl)
    throw new Error(
      "Set TEST_DATABASE_URL to a disposable PostgreSQL instance whose user can create databases. DATABASE_URL is never used by integration tests.",
    );
  const name = `ayumi_test_${crypto.randomUUID().replaceAll("-", "")}`;
  const admin = createDatabase(adminUrl);
  let created = false;
  try {
    await admin.pool.query(`CREATE DATABASE "${name}"`);
    created = true;
    const url = new URL(adminUrl);
    url.pathname = `/${name}`;
    await run(url.toString());
  } finally {
    try {
      if (created)
        await admin.pool.query(`DROP DATABASE "${name}" WITH (FORCE)`);
    } finally {
      await admin.close();
    }
  }
}

export async function withTestDatabase(run: (url: string) => Promise<void>) {
  await withEmptyTestDatabase(async (url) => {
    const database = createDatabase(url);
    try {
      await migrateDatabase(database.db);
    } finally {
      await database.close();
    }
    await run(url);
  });
}
