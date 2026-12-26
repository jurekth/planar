-- Todos gained an urgency inside their content.
UPDATE "todo" SET "content" = "content" || '{"urgency": null}'::jsonb WHERE NOT "content" ? 'urgency';
