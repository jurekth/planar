CREATE TABLE "repository_initialization" (
  "repo_id" uuid PRIMARY KEY NOT NULL,
  "operation_id" uuid NOT NULL,
  "requested_at" timestamp with time zone DEFAULT now() NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "commit_id" text,
  "actual_head" text,
  CONSTRAINT "repository_initialization_operation_id_unique" UNIQUE("operation_id"),
  CONSTRAINT "repository_initialization_repo_id_repository_id_fk" FOREIGN KEY ("repo_id") REFERENCES "repository"("id"),
  CONSTRAINT "repository_initialization_state_valid" CHECK (
    ("status" = 'pending' and "commit_id" is null and "actual_head" is null) or
    ("status" = 'applied' and "commit_id" is not null and "actual_head" is null) or
    ("status" = 'conflict' and "commit_id" is null)
  ),
  CONSTRAINT "repository_initialization_commit_valid" CHECK ("commit_id" is null or "commit_id" ~ '^[a-f0-9]{40}$'),
  CONSTRAINT "repository_initialization_head_valid" CHECK ("actual_head" is null or "actual_head" ~ '^[a-f0-9]{40}$')
);
