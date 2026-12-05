CREATE TABLE inder_offer_records (
  source_id integer NOT NULL REFERENCES data_sources(id),
  offer_id text NOT NULL,
  socrata_row_id text NOT NULL,
  offer_code text NOT NULL,
  project text NOT NULL,
  strategy text,
  activity_starts_on date,
  activity_ends_on date,
  provider_status text,
  discipline text,
  comuna text,
  verified_at timestamptz NOT NULL,
  CONSTRAINT inder_offer_records_pk PRIMARY KEY (source_id, offer_id),
  CONSTRAINT inder_offer_records_identity CHECK (
    length(trim(offer_id)) > 0
    AND length(trim(socrata_row_id)) > 0
    AND length(trim(offer_code)) > 0
    AND length(trim(project)) > 0
  ),
  CONSTRAINT inder_offer_records_activity_dates CHECK (
    activity_starts_on IS NULL
    OR activity_ends_on IS NULL
    OR activity_ends_on >= activity_starts_on
  )
);
--> statement-breakpoint

CREATE UNIQUE INDEX inder_offer_records_socrata_row_idx
  ON inder_offer_records (source_id, socrata_row_id);
--> statement-breakpoint

CREATE TABLE inder_offer_versions (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_id integer NOT NULL REFERENCES data_sources(id),
  offer_id text NOT NULL,
  change_type text NOT NULL,
  verified_at timestamptz NOT NULL,
  snapshot jsonb NOT NULL,
  CONSTRAINT inder_offer_versions_change_type CHECK (change_type IN ('new', 'changed')),
  CONSTRAINT inder_offer_versions_identity CHECK (length(trim(offer_id)) > 0),
  CONSTRAINT inder_offer_versions_snapshot CHECK (jsonb_typeof(snapshot) = 'object')
);
--> statement-breakpoint

CREATE UNIQUE INDEX inder_offer_versions_once_per_verification_idx
  ON inder_offer_versions (source_id, offer_id, verified_at);
--> statement-breakpoint

CREATE INDEX inder_offer_versions_history_idx
  ON inder_offer_versions (source_id, offer_id, id);
