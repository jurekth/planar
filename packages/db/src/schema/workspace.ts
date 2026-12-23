import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  timestamp,
  primaryKey,
  check,
  integer,
  jsonb,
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
  /** A dispatcher holds the row until then; expired claims are retried. */
  claimedUntil: timestamp("claimed_until", { withTimezone: true }),
  correlationId: uuid("correlation_id"),
  causationId: uuid("causation_id"),
  causalDepth: integer("causal_depth").notNull().default(0),
});
