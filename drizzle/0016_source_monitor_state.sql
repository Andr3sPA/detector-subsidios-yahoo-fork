CREATE TABLE source_monitor_state (
  source_key text PRIMARY KEY,
  canonical_url text NOT NULL UNIQUE,
  http_status integer,
  observed_at timestamptz NOT NULL,
  etag text,
  last_modified text,
  content_hash text,
  needs_review boolean NOT NULL DEFAULT false,
  last_change_at timestamptz,
  CONSTRAINT source_monitor_state_key CHECK (
    source_key ~ '^[a-z0-9]{4}-[a-z0-9]{4}$'
  ),
  CONSTRAINT source_monitor_state_http_status CHECK (
    http_status IS NULL OR http_status BETWEEN 100 AND 599
  ),
  CONSTRAINT source_monitor_state_hash CHECK (
    content_hash IS NULL OR content_hash ~ '^[0-9a-f]{64}$'
  ),
  CONSTRAINT source_monitor_state_review_time CHECK (
    NOT needs_review OR last_change_at IS NOT NULL
  )
);
--> statement-breakpoint
