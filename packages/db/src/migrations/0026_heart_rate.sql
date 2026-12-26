CREATE TABLE "heart_day" (
	"workspace_id" uuid NOT NULL,
	"day" date NOT NULL,
	"parts" jsonb NOT NULL,
	CONSTRAINT "heart_day_workspace_id_day_pk" PRIMARY KEY("workspace_id","day")
);
--> statement-breakpoint
ALTER TABLE "heart_day" ADD CONSTRAINT "heart_day_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Workouts now carry the time they began. The next sync fills it in for imported ones.
UPDATE "record" SET "content" = "content" || '{"start": null}'::jsonb WHERE "content"->>'kind' = 'workout' AND NOT "content" ? 'start';
