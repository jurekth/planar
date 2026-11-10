CREATE TABLE "task" (
  "id" uuid PRIMARY KEY NOT NULL,
  "repo_id" uuid NOT NULL REFERENCES "repository"("id"),
  "title" text NOT NULL,
  "description" text NOT NULL,
  "acceptance_criteria" text NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  "created_by" text NOT NULL REFERENCES "user"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "task_version_positive" CHECK ("version" > 0),
  CONSTRAINT "task_title_valid" CHECK (length(btrim("title")) between 1 and 200),
  CONSTRAINT "task_description_valid" CHECK (length("description") <= 20000),
  CONSTRAINT "task_criteria_valid" CHECK (length(btrim("acceptance_criteria")) between 1 and 20000)
);
--> statement-breakpoint
CREATE INDEX "task_repo_idx" ON "task" ("repo_id");
--> statement-breakpoint
CREATE TABLE "task_comment" (
  "id" uuid PRIMARY KEY NOT NULL,
  "task_id" uuid NOT NULL REFERENCES "task"("id"),
  "author_id" text NOT NULL REFERENCES "user"("id"),
  "body" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "task_comment_body_valid" CHECK (length(btrim("body")) between 1 and 20000)
);
--> statement-breakpoint
CREATE INDEX "task_comment_task_idx" ON "task_comment" ("task_id", "created_at");
