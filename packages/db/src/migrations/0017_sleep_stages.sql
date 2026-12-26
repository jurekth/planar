-- Readings gained the order of a night's stages. The next sync fills it in.
UPDATE "health_day" SET "reading" = "reading" || '{"stages": null}'::jsonb WHERE NOT "reading" ? 'stages';
