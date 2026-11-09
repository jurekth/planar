import {
  pgTable,
  text,
  uuid,
  jsonb,
  primaryKey,
  timestamp,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const commandReceipt = pgTable(
  "command_receipt",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    operation: text("operation").notNull(),
    key: uuid("key").notNull(),
    request: jsonb("request").$type<Record<string, unknown>>().notNull(),
    result: jsonb("result").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({
      name: "command_receipt_pk",
      columns: [t.userId, t.operation, t.key],
    }),
  ],
);
