import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  uuid,
  timestamp,
  unique,
  foreignKey,
  check,
  index,
} from "drizzle-orm/pg-core";
import { team } from "./workspace";

export const repository = pgTable(
  "repository",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id").notNull(),
    teamId: uuid("team_id").notNull(),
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
    foreignKey({
      name: "repository_team_fk",
      columns: [t.teamId, t.organisationId],
      foreignColumns: [team.id, team.organisationId],
    }),
    check(
      "repository_status_valid",
      sql`${t.status} in ('provisioning', 'ready')`,
    ),
    index("repository_team_idx").on(t.teamId),
  ],
);
