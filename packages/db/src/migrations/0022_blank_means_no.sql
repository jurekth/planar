-- A zero or No is now the same as no entry.
UPDATE "activity" SET "totals" = (
  SELECT coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
  FROM jsonb_each("totals")
  WHERE value <> '0'::jsonb
)
WHERE jsonb_path_exists("totals", '$.* ? (@ == 0)');--> statement-breakpoint
DELETE FROM "activity" WHERE "totals" = '{}'::jsonb;
