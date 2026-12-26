CREATE TABLE "record" (
	"workspace_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"day" date NOT NULL,
	"version" uuid NOT NULL,
	"demo" boolean NOT NULL,
	"content" jsonb NOT NULL,
	CONSTRAINT "record_workspace_id_id_pk" PRIMARY KEY("workspace_id","id")
);
--> statement-breakpoint
ALTER TABLE "record" ADD CONSTRAINT "record_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;