CREATE TABLE "notification_read" (
	"workspace_id" uuid NOT NULL,
	"key" text NOT NULL,
	"until" date,
	CONSTRAINT "notification_read_workspace_id_key_pk" PRIMARY KEY("workspace_id","key")
);
--> statement-breakpoint
ALTER TABLE "notification_read" ADD CONSTRAINT "notification_read_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;