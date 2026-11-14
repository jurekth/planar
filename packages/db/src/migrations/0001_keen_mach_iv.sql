CREATE TABLE "cicd_configuration" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"definition" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cicd_configuration_revision_positive" CHECK ("cicd_configuration"."revision" > 0),
	CONSTRAINT "cicd_configuration_kind" CHECK ("cicd_configuration"."definition"->>'kind' in ('pipeline', 'environment'))
);
--> statement-breakpoint
ALTER TABLE "cicd_configuration" ADD CONSTRAINT "cicd_configuration_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cicd_configuration_workspace_idx" ON "cicd_configuration" USING btree ("organisation_id");