CREATE TABLE organisation (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE team (
  id uuid PRIMARY KEY,
  organisation_id uuid NOT NULL CONSTRAINT team_organisation_id_organisation_id_fk REFERENCES organisation(id) ON DELETE CASCADE,
  name text NOT NULL,
  CONSTRAINT team_id_organisation_unique UNIQUE(id, organisation_id)
);
--> statement-breakpoint
CREATE INDEX team_organisation_idx ON team(organisation_id);
--> statement-breakpoint
CREATE TABLE membership (
  user_id text NOT NULL CONSTRAINT membership_user_id_user_id_fk REFERENCES "user"(id) ON DELETE CASCADE,
  organisation_id uuid NOT NULL CONSTRAINT membership_organisation_id_organisation_id_fk REFERENCES organisation(id) ON DELETE CASCADE,
  role text NOT NULL,
  CONSTRAINT membership_pk PRIMARY KEY(user_id, organisation_id),
  CONSTRAINT membership_role_valid CHECK (role IN ('owner', 'member', 'viewer'))
);
--> statement-breakpoint
CREATE TABLE team_membership (
  user_id text NOT NULL,
  organisation_id uuid NOT NULL,
  team_id uuid NOT NULL,
  CONSTRAINT team_membership_pk PRIMARY KEY(user_id, team_id),
  CONSTRAINT team_membership_organisation_member_fk FOREIGN KEY(user_id, organisation_id) REFERENCES membership(user_id, organisation_id) ON DELETE CASCADE,
  CONSTRAINT team_membership_organisation_team_fk FOREIGN KEY(team_id, organisation_id) REFERENCES team(id, organisation_id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE workspace_creation (
  user_id text NOT NULL CONSTRAINT workspace_creation_user_id_user_id_fk REFERENCES "user"(id) ON DELETE CASCADE,
  key uuid NOT NULL,
  organisation_name text NOT NULL,
  team_name text NOT NULL,
  organisation_id uuid NOT NULL CONSTRAINT workspace_creation_organisation_id_organisation_id_fk REFERENCES organisation(id),
  team_id uuid NOT NULL CONSTRAINT workspace_creation_team_id_team_id_fk REFERENCES team(id),
  CONSTRAINT workspace_creation_pk PRIMARY KEY(user_id, key)
);
--> statement-breakpoint
CREATE TABLE audit_event (
  id uuid PRIMARY KEY,
  organisation_id uuid NOT NULL CONSTRAINT audit_event_organisation_id_organisation_id_fk REFERENCES organisation(id),
  actor_id text NOT NULL,
  kind text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE outbox_event (
  id uuid PRIMARY KEY CONSTRAINT outbox_event_id_audit_event_id_fk REFERENCES audit_event(id),
  organisation_id uuid NOT NULL CONSTRAINT outbox_event_organisation_id_organisation_id_fk REFERENCES organisation(id),
  kind text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  delivered_at timestamp with time zone
);
