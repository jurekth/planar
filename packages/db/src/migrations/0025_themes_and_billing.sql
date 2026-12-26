ALTER TABLE "workspace" ADD COLUMN "theme" text DEFAULT 'dark' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "subscription" jsonb;