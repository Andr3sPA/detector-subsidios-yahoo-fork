CREATE TABLE source_monitor_reviews (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_key text NOT NULL,
  decision text NOT NULL,
  note text NOT NULL,
  reviewed_by text NOT NULL,
  workflow_run_id text NOT NULL UNIQUE,
  reviewed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT source_monitor_reviews_source_fk
    FOREIGN KEY (source_key) REFERENCES source_monitor_state (source_key),
  CONSTRAINT source_monitor_reviews_decision
    CHECK (decision IN ('no_catalog_change', 'follow_up_required')),
  CONSTRAINT source_monitor_reviews_note
    CHECK (length(trim(note)) BETWEEN 1 AND 500),
  CONSTRAINT source_monitor_reviews_reviewer
    CHECK (reviewed_by ~ '^[A-Za-z0-9]([A-Za-z0-9-]{0,37}[A-Za-z0-9])?$'),
  CONSTRAINT source_monitor_reviews_run_id
    CHECK (workflow_run_id ~ '^[0-9]{1,20}$')
);
--> statement-breakpoint
CREATE INDEX source_monitor_reviews_history_idx
  ON source_monitor_reviews (source_key, reviewed_at, id);
--> statement-breakpoint
