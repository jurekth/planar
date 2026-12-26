ALTER TABLE "workspace" ADD COLUMN "sex" text;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "height" double precision;--> statement-breakpoint
-- Weight is now a body measurement, one a day, instead of a clinical result.
UPDATE "record" SET "content" = jsonb_build_object('kind', 'body', 'weight', "content"->'value', 'bodyFat', NULL, 'waist', NULL)
WHERE ("workspace_id", "id") IN (
  SELECT DISTINCT ON ("workspace_id", "day") "workspace_id", "id" FROM "record"
  WHERE "content"->>'kind' = 'clinical' AND "content"->>'name' = 'Weight' AND "content"->>'unit' = 'kg'
    AND ("content"->>'value')::numeric BETWEEN 20 AND 400
  ORDER BY "workspace_id", "day", "id" DESC
);--> statement-breakpoint
-- Macros now add up to the energy. Goals that don't keep the energy and the split between the macros.
UPDATE "workspace" SET "nutrition_goals" = jsonb_build_object(
  'energy', g.energy, 'protein', g.protein, 'fat', g.fat,
  'carbs', round((g.energy - 4 * g.protein - 9 * g.fat) / 4)
)
FROM (
  SELECT "id", energy,
    floor(CASE WHEN supplied > 0 THEN protein * energy / supplied ELSE energy * 0.1 / 4 END) AS protein,
    floor(CASE WHEN supplied > 0 THEN fat * energy / supplied ELSE energy * 0.35 / 9 END) AS fat
  FROM (
    SELECT "id", (goals->>'energy')::numeric AS energy, (goals->>'protein')::numeric AS protein, (goals->>'fat')::numeric AS fat,
      4 * (goals->>'protein')::numeric + 4 * (goals->>'carbs')::numeric + 9 * (goals->>'fat')::numeric AS supplied
    FROM (SELECT "id", "nutrition_goals" AS goals FROM "workspace" WHERE jsonb_typeof("nutrition_goals") = 'object') AS stored
  ) AS totals
  WHERE abs(energy - supplied) > 4
) AS g
WHERE "workspace"."id" = g."id";
