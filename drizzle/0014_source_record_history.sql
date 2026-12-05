CREATE TABLE source_record_versions (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_id integer NOT NULL REFERENCES data_sources(id),
  external_id text NOT NULL,
  change_type text NOT NULL,
  verified_at timestamptz NOT NULL,
  snapshot jsonb NOT NULL,
  CONSTRAINT source_record_versions_change_type CHECK (change_type IN ('new', 'changed')),
  CONSTRAINT source_record_versions_identity CHECK (length(trim(external_id)) > 0),
  CONSTRAINT source_record_versions_snapshot CHECK (jsonb_typeof(snapshot) = 'object')
);
--> statement-breakpoint

CREATE UNIQUE INDEX source_record_versions_once_per_verification_idx
  ON source_record_versions (source_id, external_id, verified_at);
--> statement-breakpoint

CREATE INDEX source_record_versions_history_idx
  ON source_record_versions (source_id, external_id, id);
