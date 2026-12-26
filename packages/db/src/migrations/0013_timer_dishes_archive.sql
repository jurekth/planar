CREATE TABLE "dish" (
	"workspace_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"version" uuid NOT NULL,
	"content" jsonb NOT NULL,
	CONSTRAINT "dish_workspace_id_id_pk" PRIMARY KEY("workspace_id","id")
);
--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "timer" jsonb;--> statement-breakpoint
ALTER TABLE "dish" ADD CONSTRAINT "dish_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Todos can repeat and activities can be archived. Both are part of existing content.
UPDATE "todo" SET "content" = "content" || '{"repeat": null}'::jsonb WHERE NOT "content" ? 'repeat';--> statement-breakpoint
UPDATE "workspace" SET "activities" = (
  SELECT jsonb_agg('{"archived": false}'::jsonb || item ORDER BY position)
  FROM jsonb_array_elements("activities") WITH ORDINALITY AS list(item, position)
) WHERE jsonb_array_length("activities") > 0;
