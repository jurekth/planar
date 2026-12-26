CREATE TABLE "health_day" (
	"workspace_id" uuid NOT NULL,
	"day" date NOT NULL,
	"reading" jsonb NOT NULL,
	CONSTRAINT "health_day_workspace_id_day_pk" PRIMARY KEY("workspace_id","day")
);
--> statement-breakpoint
CREATE TABLE "journal" (
	"workspace_id" uuid NOT NULL,
	"day" date NOT NULL,
	"version" uuid DEFAULT gen_random_uuid() NOT NULL,
	"content" jsonb NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "journal_workspace_id_day_pk" PRIMARY KEY("workspace_id","day")
);
--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "health_connection" jsonb;--> statement-breakpoint
ALTER TABLE "health_day" ADD CONSTRAINT "health_day_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal" ADD CONSTRAINT "journal_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
INSERT INTO "journal" ("workspace_id", "day", "content", "updated_at")
SELECT "workspace_id", "day",
  jsonb_build_object('title', '', 'body', "note", 'mood', NULL, 'energy', NULL, 'tags', '[]'::jsonb),
  to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
FROM "activity" WHERE "note" <> '';--> statement-breakpoint
ALTER TABLE "activity" DROP COLUMN "note";--> statement-breakpoint
DELETE FROM "activity" WHERE "totals" = '{}'::jsonb;
