-- Workspaces with history under the implicit catalog keep it as explicit columns.
UPDATE "workspace" SET "activities" = CASE
  WHEN EXISTS (SELECT 1 FROM "activity" WHERE "activity"."workspace_id" = "workspace"."id") THEN
    '[{"id":"Sleep","name":"Sleep","kind":"time"},{"id":"Work","name":"Work","kind":"time"},{"id":"Exercise","name":"Exercise","kind":"time"},{"id":"Meals","name":"Meals","kind":"time"},{"id":"Learning","name":"Learning","kind":"time"},{"id":"Chores","name":"Chores","kind":"time"},{"id":"Social","name":"Social","kind":"time"},{"id":"Hobbies","name":"Hobbies","kind":"time"},{"id":"Relaxation","name":"Relaxation","kind":"time"},{"id":"Other","name":"Other","kind":"time"},{"id":"steps","name":"Steps","kind":"count","target":10000},{"id":"meditation","name":"Meditated","kind":"answer"},{"id":"mood","name":"Mood","kind":"rating"}]'::jsonb
  ELSE '[]'::jsonb
END
WHERE "activities" IS NULL;--> statement-breakpoint
-- Daily targets become the value with the darkest shade. Durations used a fixed two hours.
UPDATE "workspace" SET "activities" = COALESCE((
  SELECT jsonb_agg((item - 'target') || jsonb_build_object(
    'full', CASE item->>'kind' WHEN 'time' THEN '120'::jsonb WHEN 'count' THEN item->'target' ELSE 'null'::jsonb END,
    'unit', NULL
  ) ORDER BY position)
  FROM jsonb_array_elements("activities") WITH ORDINALITY AS entry(item, position)
), '[]'::jsonb);--> statement-breakpoint
ALTER TABLE "workspace" ALTER COLUMN "activities" SET DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "workspace" ALTER COLUMN "activities" SET NOT NULL;
