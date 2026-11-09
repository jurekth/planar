CREATE TABLE command_receipt (
  user_id text NOT NULL CONSTRAINT command_receipt_user_id_user_id_fk REFERENCES "user"(id) ON DELETE CASCADE,
  operation text NOT NULL,
  key uuid NOT NULL,
  request jsonb NOT NULL,
  result jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT command_receipt_pk PRIMARY KEY(user_id, operation, key)
);
--> statement-breakpoint
INSERT INTO command_receipt(user_id, operation, key, request, result)
SELECT user_id, 'workspace.create', key,
       jsonb_build_object('organisationName', organisation_name, 'teamName', team_name),
       jsonb_build_object('organisationId', organisation_id, 'teamId', team_id)
FROM workspace_creation;
--> statement-breakpoint
DROP TABLE workspace_creation;
--> statement-breakpoint
CREATE TABLE repository (
  id uuid PRIMARY KEY,
  organisation_id uuid NOT NULL,
  team_id uuid NOT NULL,
  name text NOT NULL,
  description text NOT NULL,
  storage_node_id uuid NOT NULL,
  status text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT repository_organisation_name_unique UNIQUE(organisation_id, name),
  CONSTRAINT repository_team_fk FOREIGN KEY(team_id, organisation_id) REFERENCES team(id, organisation_id),
  CONSTRAINT repository_status_valid CHECK (status IN ('provisioning', 'ready'))
);
--> statement-breakpoint
CREATE INDEX repository_team_idx ON repository(team_id);
