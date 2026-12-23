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
CREATE TABLE "cicd_configuration" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"definition" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cicd_configuration_revision_positive" CHECK ("cicd_configuration"."revision" > 0),
	CONSTRAINT "cicd_configuration_kind" CHECK ("cicd_configuration"."definition"->>'kind' in ('pipeline', 'environment'))
);
--> statement-breakpoint
CREATE TABLE "cicd_run" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"pipeline_id" uuid NOT NULL,
	"state" text NOT NULL,
	"origin" jsonb NOT NULL,
	"commit_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	CONSTRAINT "cicd_run_state" CHECK ("cicd_run"."state" in ('pending','running','waiting_on_human','failed','succeeded','skipped','canceled'))
);
--> statement-breakpoint
CREATE TABLE "cicd_step_run" (
	"id" uuid PRIMARY KEY NOT NULL,
	"run_id" uuid NOT NULL,
	"step_id" uuid NOT NULL,
	"step_name" text NOT NULL,
	"position" integer NOT NULL,
	"state" text NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	CONSTRAINT "cicd_step_run_state" CHECK ("cicd_step_run"."state" in ('pending','running','waiting_on_human','failed','succeeded','skipped','canceled'))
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
CREATE TABLE "code_change" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"repository_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"title" text NOT NULL,
	"state" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "code_change_number" UNIQUE("repository_id","number"),
	CONSTRAINT "code_change_state" CHECK ("code_change"."state" in ('open','merged','closed'))
);
--> statement-breakpoint
CREATE TABLE "code_change_version" (
	"code_change_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"base_revision" text NOT NULL,
	"head_revision" text NOT NULL,
	"created_by_run" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "code_change_version_code_change_id_version_pk" PRIMARY KEY("code_change_id","version")
);
--> statement-breakpoint
CREATE TABLE "effect_receipt" (
	"idempotency_key" text PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"request" jsonb NOT NULL,
	"result" jsonb,
	"provider_ref" text,
	"simulated" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "effect_receipt_status" CHECK ("effect_receipt"."status" in ('requested','succeeded','failed','uncertain'))
);
--> statement-breakpoint
CREATE TABLE "execution_worker" (
	"id" text PRIMARY KEY NOT NULL,
	"agent_runtime" text NOT NULL,
	"simulated" boolean NOT NULL,
	"scripted_agent_mode" text,
	"temporal_ui_url" text,
	"heartbeat_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resource_reservation" (
	"organisation_id" uuid NOT NULL,
	"resource_kind" text NOT NULL,
	"resource_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resource_reservation_resource_kind_resource_id_run_id_pk" PRIMARY KEY("resource_kind","resource_id","run_id")
);
--> statement-breakpoint
CREATE TABLE "run_log" (
	"run_id" uuid NOT NULL,
	"attempt_id" uuid,
	"seq" integer NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "run_log_run_id_seq_pk" PRIMARY KEY("run_id","seq")
);
--> statement-breakpoint
CREATE TABLE "scripted_agent_task" (
	"idempotency_key" text PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"attempt_id" uuid NOT NULL,
	"node_id" uuid NOT NULL,
	"task_token" text NOT NULL,
	"request" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "trigger_delivery" (
	"trigger_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"organisation_id" uuid NOT NULL,
	"outcome" text NOT NULL,
	"run_id" uuid,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trigger_delivery_trigger_id_event_id_pk" PRIMARY KEY("trigger_id","event_id")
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
	"guarded" jsonb NOT NULL,
	"prompt" text NOT NULL,
	"decision" text,
	"decision_body" text,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"invalidated_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workflow_node_attempt" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"node_id" uuid NOT NULL,
	"activation_id" text NOT NULL,
	"attempt" integer NOT NULL,
	"idempotency_key" text NOT NULL,
	"state" text NOT NULL,
	"inputs" jsonb NOT NULL,
	"outputs" jsonb,
	"failure_reason" text,
	"usage" jsonb,
	"simulated" boolean DEFAULT false NOT NULL,
	"transcript_ref" text,
	"candidates" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	CONSTRAINT "workflow_node_attempt_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "workflow_node_attempt_number" UNIQUE("run_id","node_id","activation_id","attempt"),
	CONSTRAINT "workflow_node_attempt_positive" CHECK ("workflow_node_attempt"."attempt">0),
	CONSTRAINT "workflow_node_attempt_outputs_require_success" CHECK ("workflow_node_attempt"."outputs" is null or "workflow_node_attempt"."state" = 'succeeded')
);
--> statement-breakpoint
CREATE TABLE "workflow_run" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organisation_id" uuid NOT NULL,
	"issue_id" uuid,
	"version_id" uuid NOT NULL,
	"state" text NOT NULL,
	"origin" jsonb NOT NULL,
	"issue_version" integer,
	"current_node_id" uuid,
	"failure_reason" text,
	"block_reason" text,
	"capacity_key" text NOT NULL,
	"result" jsonb,
	"core_version" integer NOT NULL,
	"spend_usd" double precision DEFAULT 0 NOT NULL,
	"snapshot" jsonb NOT NULL,
	"correlation_id" uuid NOT NULL,
	"causation_event_id" uuid,
	"causal_depth" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workflow_run_workspace_id" UNIQUE("id","organisation_id"),
	CONSTRAINT "workflow_run_state" CHECK ("workflow_run"."state" in ('pending','running','waiting_on_human','failed','succeeded','skipped','canceled')),
	CONSTRAINT "workflow_run_issue_pinned" CHECK (("workflow_run"."issue_id" is null) = ("workflow_run"."issue_version" is null))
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
	"delivered_at" timestamp with time zone,
	"claimed_until" timestamp with time zone,
	"correlation_id" uuid,
	"causation_id" uuid,
	"causal_depth" integer DEFAULT 0 NOT NULL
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
	"run_id" uuid,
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
CREATE TABLE "issue_version" (
	"issue_id" uuid NOT NULL,
	"organisation_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"acceptance_criteria" text NOT NULL,
	"status" text NOT NULL,
	"assignee_id" text,
	"delegate_agent_id" uuid,
	"project_ids" jsonb NOT NULL,
	"tag_ids" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "issue_version_issue_id_version_pk" PRIMARY KEY("issue_id","version")
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "configuration" ADD CONSTRAINT "configuration_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_version" ADD CONSTRAINT "workflow_version_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_version" ADD CONSTRAINT "workflow_version_workflow_id_organisation_id_configuration_id_organisation_id_fk" FOREIGN KEY ("workflow_id","organisation_id") REFERENCES "public"."configuration"("id","organisation_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cicd_configuration" ADD CONSTRAINT "cicd_configuration_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cicd_run" ADD CONSTRAINT "cicd_run_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cicd_run" ADD CONSTRAINT "cicd_run_pipeline_id_cicd_configuration_id_fk" FOREIGN KEY ("pipeline_id") REFERENCES "public"."cicd_configuration"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cicd_step_run" ADD CONSTRAINT "cicd_step_run_run_id_cicd_run_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."cicd_run"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "command_receipt" ADD CONSTRAINT "command_receipt_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "code_change" ADD CONSTRAINT "code_change_repository_id_organisation_id_repository_id_organisation_id_fk" FOREIGN KEY ("repository_id","organisation_id") REFERENCES "public"."repository"("id","organisation_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "code_change_version" ADD CONSTRAINT "code_change_version_code_change_id_code_change_id_fk" FOREIGN KEY ("code_change_id") REFERENCES "public"."code_change"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "effect_receipt" ADD CONSTRAINT "effect_receipt_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_reservation" ADD CONSTRAINT "resource_reservation_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scripted_agent_task" ADD CONSTRAINT "scripted_agent_task_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trigger_delivery" ADD CONSTRAINT "trigger_delivery_organisation_id_organisation_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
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
ALTER TABLE "issue_version" ADD CONSTRAINT "issue_version_issue_id_organisation_id_issue_id_organisation_id_fk" FOREIGN KEY ("issue_id","organisation_id") REFERENCES "public"."issue"("id","organisation_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "configuration_workspace_idx" ON "configuration" USING btree ("organisation_id");--> statement-breakpoint
CREATE INDEX "cicd_configuration_workspace_idx" ON "cicd_configuration" USING btree ("organisation_id");--> statement-breakpoint
CREATE INDEX "cicd_run_pipeline_idx" ON "cicd_run" USING btree ("organisation_id","pipeline_id","created_at");--> statement-breakpoint
CREATE INDEX "cicd_step_run_run_idx" ON "cicd_step_run" USING btree ("run_id","position");--> statement-breakpoint
CREATE INDEX "effect_receipt_run_idx" ON "effect_receipt" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "workflow_checkpoint_run_idx" ON "workflow_checkpoint" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "workflow_run_workspace_idx" ON "workflow_run" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE INDEX "workflow_run_capacity_idx" ON "workflow_run" USING btree ("capacity_key","state");--> statement-breakpoint
CREATE INDEX "workflow_run_correlation_idx" ON "workflow_run" USING btree ("correlation_id");--> statement-breakpoint
CREATE INDEX "issue_workspace_idx" ON "issue" USING btree ("organisation_id");--> statement-breakpoint
CREATE INDEX "issue_comment_issue_idx" ON "issue_comment" USING btree ("issue_id","created_at");--> statement-breakpoint
CREATE INDEX "issue_tag_change_issue_idx" ON "issue_tag_change" USING btree ("issue_id","created_at");