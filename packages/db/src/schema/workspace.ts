import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  timestamp,
  primaryKey,
  unique,
  foreignKey,
  check,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import type { MembershipRole } from "@newfront/domain";
import { user } from "./auth";

export const organisation = pgTable("organisation", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
export const team = pgTable(
  "team",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [
    unique("team_id_organisation_unique").on(t.id, t.organisationId),
    index("team_organisation_idx").on(t.organisationId),
  ],
);
export const membership = pgTable(
  "membership",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id, { onDelete: "cascade" }),
    role: text("role").$type<MembershipRole>().notNull(),
  },
  (t) => [
    primaryKey({
      name: "membership_pk",
      columns: [t.userId, t.organisationId],
    }),
    check(
      "membership_role_valid",
      sql`${t.role} in ('owner', 'member', 'viewer')`,
    ),
  ],
);
export const teamMembership = pgTable(
  "team_membership",
  {
    userId: text("user_id").notNull(),
    organisationId: uuid("organisation_id").notNull(),
    teamId: uuid("team_id").notNull(),
  },
  (t) => [
    primaryKey({ name: "team_membership_pk", columns: [t.userId, t.teamId] }),
    foreignKey({
      name: "team_membership_organisation_member_fk",
      columns: [t.userId, t.organisationId],
      foreignColumns: [membership.userId, membership.organisationId],
    }).onDelete("cascade"),
    foreignKey({
      name: "team_membership_organisation_team_fk",
      columns: [t.teamId, t.organisationId],
      foreignColumns: [team.id, team.organisationId],
    }).onDelete("cascade"),
  ],
);
export const auditEvent = pgTable("audit_event", {
  id: uuid("id").primaryKey(),
  organisationId: uuid("organisation_id")
    .notNull()
    .references(() => organisation.id),
  actorId: text("actor_id").notNull(),
  kind: text("kind").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
export const outboxEvent = pgTable("outbox_event", {
  id: uuid("id")
    .primaryKey()
    .references(() => auditEvent.id),
  organisationId: uuid("organisation_id")
    .notNull()
    .references(() => organisation.id),
  kind: text("kind").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
});
