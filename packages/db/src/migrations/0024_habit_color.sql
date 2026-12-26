-- Habits gained a color. Suggested ones get theirs, others take turns.
UPDATE "workspace" SET "activities" = (
  SELECT jsonb_agg(jsonb_build_object('color', coalesce(
    '{"gym": "orange", "running": "green", "climbing": "purple", "reading": "blue", "Learning": "purple", "Work": "gray", "Sleep": "purple", "steps": "orange", "meditation": "teal", "mood": "pink", "energy": "yellow"}'::jsonb ->> (item ->> 'id'),
    (ARRAY['blue', 'teal', 'green', 'yellow', 'orange', 'pink', 'purple', 'gray'])[(position % 8) + 1]
  )) || item ORDER BY position)
  FROM jsonb_array_elements("activities") WITH ORDINALITY AS list(item, position)
) WHERE jsonb_array_length("activities") > 0;
