import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  uuid,
  timestamp,
  unique,
  check,
} from "drizzle-orm/pg-core";
import { organisation } from "./workspace";

export const repository = pgTable(
  "repository",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id),
    setupError: text("setup_error"),
    sourceRevision: text("source_revision"),
    name: text("name").notNull(),
    description: text("description").notNull(),
    storageNodeId: uuid("storage_node_id").notNull(),
    status: text("status").$type<"provisioning" | "ready">().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("repository_organisation_name_unique").on(t.organisationId, t.name),
    unique("repository_id_organisation_unique").on(t.id, t.organisationId),
    check(
      "repository_status_valid",
      sql`${t.status} in ('provisioning', 'ready')`,
    ),
  ],
);

export const repositoryInitialization = pgTable(
  "repository_initialization",
  {
    repoId: uuid("repo_id")
      .primaryKey()
      .references(() => repository.id),
    operationId: uuid("operation_id").notNull().unique(),
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    status: text("status")
      .$type<"pending" | "applied" | "conflict">()
      .notNull()
      .default("pending"),
    commitId: text("commit_id"),
    actualHead: text("actual_head"),
  },
  (t) => [
    check(
      "repository_initialization_state_valid",
      sql`(${t.status} = 'pending' and ${t.commitId} is null and ${t.actualHead} is null) or (${t.status} = 'applied' and ${t.commitId} is not null and ${t.actualHead} is null) or (${t.status} = 'conflict' and ${t.commitId} is null)`,
    ),
    check(
      "repository_initialization_commit_valid",
      sql`${t.commitId} is null or ${t.commitId} ~ '^[a-f0-9]{40}$'`,
    ),
    check(
      "repository_initialization_head_valid",
      sql`${t.actualHead} is null or ${t.actualHead} ~ '^[a-f0-9]{40}$'`,
    ),
  ],
);
