-- Activities gained an icon. Existing ones keep what was shown for their ID or type.
UPDATE "workspace" SET "activities" = (
  SELECT jsonb_agg(jsonb_build_object('icon', coalesce(
    '{"Sleep": "moon", "Work": "briefcase", "Exercise": "dumbbell", "Meals": "meal", "Learning": "learning", "Chores": "home", "Social": "people", "Hobbies": "play", "Relaxation": "sun", "Other": "tag", "steps": "steps", "mood": "smile", "reading": "book", "running": "pulse", "gym": "dumbbell", "climbing": "mountain", "meditation": "sun", "energy": "bolt"}'::jsonb ->> (item ->> 'id'),
    '{"time": "clock", "count": "number", "answer": "check", "rating": "star"}'::jsonb ->> (item ->> 'kind')
  )) || item ORDER BY position)
  FROM jsonb_array_elements("activities") WITH ORDINALITY AS list(item, position)
) WHERE jsonb_array_length("activities") > 0;
