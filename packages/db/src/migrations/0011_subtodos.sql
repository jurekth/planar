-- Todos gained a list of subtodos inside their content.
UPDATE "todo" SET "content" = "content" || '{"subtodos": []}'::jsonb WHERE NOT "content" ? 'subtodos';
