ALTER TABLE "record" ADD COLUMN "source" text;--> statement-breakpoint
UPDATE "record" SET "source" = 'demo' WHERE "demo";
