CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "configuration" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"definition" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"template_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "configuration_workspace_id" UNIQUE("id","organisation_id"),
	CONSTRAINT "configuration_template_key" UNIQUE("organisation_id","template_key"),
	CONSTRAINT "configuration_revision_positive" CHECK ("configuration"."revision">0),
	CONSTRAINT "configuration_kind" CHECK ("configuration"."definition"->>'kind' in ('tag','tag_group','workflow','trigger','policy','agent','project'))
);
--> statement-breakpoint
CREATE TABLE "workflow_version" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"workflow_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"definition" jsonb NOT NULL,
	"changelog" text NOT NULL,
	"content_hash" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workflow_version_number" UNIQUE("workflow_id","number"),
	CONSTRAINT "workflow_version_workspace_id" UNIQUE("id","organisation_id"),
	CONSTRAINT "workflow_version_number_positive" CHECK ("workflow_version"."number">0)
);
--> statement-breakpoint
CREATE TABLE "command_receipt" (
	"user_id" text NOT NULL,
	"operation" text NOT NULL,
	"key" uuid NOT NULL,
	"request" jsonb NOT NULL,
	"result" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "command_receipt_pk" PRIMARY KEY("user_id","operation","key")
);
--> statement-breakpoint
CREATE TABLE "workflow_checkpoint" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"node_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"required_approver_ids" jsonb NOT NULL,
	"result_revision" text NOT NULL,
	"issue_version" integer NOT NULL,
	"change_set" jsonb NOT NULL,
	"prompt" text NOT NULL,
	"decision" text,
	"decided_by" text,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "workflow_node_attempt" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"node_id" uuid NOT NULL,
	"attempt" integer NOT NULL,
	"state" text NOT NULL,
	"inputs" jsonb NOT NULL,
	"outputs" jsonb,
	"failure_reason" text,
	"usage" jsonb,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	CONSTRAINT "workflow_node_attempt_number" UNIQUE("run_id","node_id","attempt"),
	CONSTRAINT "workflow_node_attempt_positive" CHECK ("workflow_node_attempt"."attempt">0)
);
--> statement-breakpoint
CREATE TABLE "workflow_run" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"issue_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"state" text NOT NULL,
	"origin" jsonb NOT NULL,
	"issue_version" integer NOT NULL,
	"current_node_id" uuid,
	"failure_reason" text,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workflow_run_workspace_id" UNIQUE("id","organisation_id"),
	CONSTRAINT "workflow_run_state" CHECK ("workflow_run"."state" in ('pending','running','waiting_on_human','failed','succeeded','skipped','canceled'))
);
--> statement-breakpoint
CREATE TABLE "audit_event" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"actor_id" text NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "membership" (
	"user_id" text NOT NULL,
	"organisation_id" uuid NOT NULL,
	"role" text NOT NULL,
	CONSTRAINT "membership_pk" PRIMARY KEY("user_id","organisation_id"),
	CONSTRAINT "membership_role_valid" CHECK ("membership"."role" in ('owner', 'member', 'viewer'))
);
--> statement-breakpoint
CREATE TABLE "organisation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outbox_event" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivered_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "repository" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"setup_error" text,
	"source_revision" text,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"storage_node_id" uuid NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "repository_organisation_name_unique" UNIQUE("organisation_id","name"),
	CONSTRAINT "repository_id_organisation_unique" UNIQUE("id","organisation_id"),
	CONSTRAINT "repository_status_valid" CHECK ("repository"."status" in ('provisioning', 'ready'))
);
--> statement-breakpoint
CREATE TABLE "repository_initialization" (
	"repo_id" uuid PRIMARY KEY NOT NULL,
	"operation_id" uuid NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"commit_id" text,
	"actual_head" text,
	CONSTRAINT "repository_initialization_operation_id_unique" UNIQUE("operation_id"),
	CONSTRAINT "repository_initialization_state_valid" CHECK (("repository_initialization"."status" = 'pending' and "repository_initialization"."commit_id" is null and "repository_initialization"."actual_head" is null) or ("repository_initialization"."status" = 'applied' and "repository_initialization"."commit_id" is not null and "repository_initialization"."actual_head" is null) or ("repository_initialization"."status" = 'conflict' and "repository_initialization"."commit_id" is null)),
	CONSTRAINT "repository_initialization_commit_valid" CHECK ("repository_initialization"."commit_id" is null or "repository_initialization"."commit_id" ~ '^[a-f0-9]{40}$'),
	CONSTRAINT "repository_initialization_head_valid" CHECK ("repository_initialization"."actual_head" is null or "repository_initialization"."actual_head" ~ '^[a-f0-9]{40}$')
);
--> statement-breakpoint
CREATE TABLE "issue" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"scope" text DEFAULT 'workspace' NOT NULL,
	"status" text DEFAULT 'backlog' NOT NULL,
	"assignee_id" text,
	"delegate_agent_id" uuid,
	"project_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"acceptance_criteria" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "issue_id_workspace_unique" UNIQUE("id","organisation_id"),
	CONSTRAINT "issue_status_valid" CHECK ("issue"."status" in ('backlog','active','done','canceled')),
	CONSTRAINT "issue_version_positive" CHECK ("issue"."version" > 0),
	CONSTRAINT "issue_title_valid" CHECK (length(btrim("issue"."title")) between 1 and 200),
	CONSTRAINT "issue_description_valid" CHECK (length("issue"."description") <= 20000),
	CONSTRAINT "issue_criteria_valid" CHECK (length("issue"."acceptance_criteria") <= 20000)
);
--> statement-breakpoint
CREATE TABLE "issue_comment" (
	"id" uuid PRIMARY KEY NOT NULL,
	"issue_id" uuid NOT NULL,
	"author_id" text NOT NULL,
	"kind" text DEFAULT 'comment' NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "issue_comment_body_valid" CHECK (length(btrim("issue_comment"."body")) between 1 and 20000)
);
--> statement-breakpoint
CREATE TABLE "issue_repository" (
	"issue_id" uuid NOT NULL,
	"repo_id" uuid NOT NULL,
	"organisation_id" uuid NOT NULL,
	CONSTRAINT "issue_repository_issue_id_repo_id_pk" PRIMARY KEY("issue_id","repo_id")
);
--> statement-breakpoint
CREATE TABLE "issue_tag" (
	"issue_id" uuid NOT NULL,
	"organisation_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	"exclusive_group_id" uuid,
	CONSTRAINT "issue_tag_issue_id_tag_id_pk" PRIMARY KEY("issue_id","tag_id"),
	CONSTRAINT "issue_exclusive_tag_group" UNIQUE("issue_id","exclusive_group_id")
);
--> statement-breakpoint
CREATE TABLE "issue_tag_change" (
	"id" uuid PRIMARY KEY NOT NULL,
	"mutation_id" uuid NOT NULL,
	"issue_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	"tag_name" text NOT NULL,
	"effect" text NOT NULL,
	"source" text NOT NULL,
	"actor_id" text NOT NULL,
	"trigger_id" uuid,
	"run_id" uuid,
	"agent_id" uuid,
	"issue_version" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "configuration" ADD CONSTRAINT "configuration_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_version" ADD CONSTRAINT "workflow_version_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_version" ADD CONSTRAINT "workflow_version_workflow_id_organisation_id_configuration_id_organisation_id_fk" FOREIGN KEY ("workflow_id","organisation_id") REFERENCES "public"."configuration"("id","organisation_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "command_receipt" ADD CONSTRAINT "command_receipt_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_checkpoint" ADD CONSTRAINT "workflow_checkpoint_run_id_organisation_id_workflow_run_id_organisation_id_fk" FOREIGN KEY ("run_id","organisation_id") REFERENCES "public"."workflow_run"("id","organisation_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_node_attempt" ADD CONSTRAINT "workflow_node_attempt_run_id_organisation_id_workflow_run_id_organisation_id_fk" FOREIGN KEY ("run_id","organisation_id") REFERENCES "public"."workflow_run"("id","organisation_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_run" ADD CONSTRAINT "workflow_run_issue_id_organisation_id_issue_id_organisation_id_fk" FOREIGN KEY ("issue_id","organisation_id") REFERENCES "public"."issue"("id","organisation_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_run" ADD CONSTRAINT "workflow_run_version_id_organisation_id_workflow_version_id_organisation_id_fk" FOREIGN KEY ("version_id","organisation_id") REFERENCES "public"."workflow_version"("id","organisation_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_event" ADD CONSTRAINT "audit_event_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membership" ADD CONSTRAINT "membership_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membership" ADD CONSTRAINT "membership_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outbox_event" ADD CONSTRAINT "outbox_event_id_audit_event_id_fk" FOREIGN KEY ("id") REFERENCES "public"."audit_event"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outbox_event" ADD CONSTRAINT "outbox_event_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repository" ADD CONSTRAINT "repository_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repository_initialization" ADD CONSTRAINT "repository_initialization_repo_id_repository_id_fk" FOREIGN KEY ("repo_id") REFERENCES "public"."repository"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue" ADD CONSTRAINT "issue_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue" ADD CONSTRAINT "issue_assignee_id_user_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue" ADD CONSTRAINT "issue_delegate_agent_id_configuration_id_fk" FOREIGN KEY ("delegate_agent_id") REFERENCES "public"."configuration"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue" ADD CONSTRAINT "issue_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_comment" ADD CONSTRAINT "issue_comment_issue_id_issue_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issue"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_comment" ADD CONSTRAINT "issue_comment_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_repository" ADD CONSTRAINT "issue_repository_issue_id_organisation_id_issue_id_organisation_id_fk" FOREIGN KEY ("issue_id","organisation_id") REFERENCES "public"."issue"("id","organisation_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_repository" ADD CONSTRAINT "issue_repository_repo_id_organisation_id_repository_id_organisation_id_fk" FOREIGN KEY ("repo_id","organisation_id") REFERENCES "public"."repository"("id","organisation_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_tag" ADD CONSTRAINT "issue_tag_exclusive_group_id_configuration_id_fk" FOREIGN KEY ("exclusive_group_id") REFERENCES "public"."configuration"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_tag" ADD CONSTRAINT "issue_tag_issue_id_organisation_id_issue_id_organisation_id_fk" FOREIGN KEY ("issue_id","organisation_id") REFERENCES "public"."issue"("id","organisation_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_tag" ADD CONSTRAINT "issue_tag_tag_id_organisation_id_configuration_id_organisation_id_fk" FOREIGN KEY ("tag_id","organisation_id") REFERENCES "public"."configuration"("id","organisation_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_tag_change" ADD CONSTRAINT "issue_tag_change_issue_id_issue_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issue"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "configuration_workspace_idx" ON "configuration" USING btree ("organisation_id");--> statement-breakpoint
CREATE INDEX "issue_workspace_idx" ON "issue" USING btree ("organisation_id");--> statement-breakpoint
CREATE INDEX "issue_comment_issue_idx" ON "issue_comment" USING btree ("issue_id","created_at");--> statement-breakpoint
CREATE INDEX "issue_tag_change_issue_idx" ON "issue_tag_change" USING btree ("issue_id","created_at");