CREATE TYPE opportunity_discovery_run_status AS ENUM (
  'running', 'completed', 'blocked_quota', 'failed'
);
--> statement-breakpoint
CREATE TYPE opportunity_discovery_item_status AS ENUM (
  'pending', 'processing', 'needs_review', 'blocked_quota', 'timed_out', 'invalid_output'
);
--> statement-breakpoint
CREATE TABLE opportunity_discovery_state (
  id text PRIMARY KEY,
  last_started_at timestamptz,
  lease_token text,
  lease_until timestamptz,
  status opportunity_discovery_run_status,
  error_code text,
  CONSTRAINT opportunity_discovery_state_singleton CHECK (id = 'global'),
  CONSTRAINT opportunity_discovery_state_lease CHECK (
    (lease_token IS NULL AND lease_until IS NULL)
    OR (lease_token IS NOT NULL AND lease_until IS NOT NULL)
  ),
  CONSTRAINT opportunity_discovery_state_status CHECK (
    (status = 'running' AND lease_token IS NOT NULL AND error_code IS NULL)
    OR (status = 'completed' AND lease_token IS NULL AND error_code IS NULL)
    OR (status IN ('blocked_quota', 'failed') AND lease_token IS NULL AND error_code IS NOT NULL)
    OR (status IS NULL AND lease_token IS NULL AND error_code IS NULL)
  ),
  CONSTRAINT opportunity_discovery_state_error_code CHECK (
    error_code IS NULL OR error_code ~ '^[A-Z][A-Z0-9_]{0,39}$'
  )
);
--> statement-breakpoint
CREATE TABLE opportunity_discovery_items (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_item_key text NOT NULL UNIQUE,
  source_key text NOT NULL,
  source_url text NOT NULL,
  title text NOT NULL,
  license text NOT NULL,
  source_excerpt text NOT NULL,
  status opportunity_discovery_item_status NOT NULL DEFAULT 'pending',
  proposal jsonb,
  edition_identifier text,
  is_complete boolean NOT NULL DEFAULT false,
  error_code text,
  checkpoint_at timestamptz NOT NULL,
  model_started_at timestamptz,
  model_completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT opportunity_discovery_items_key CHECK (source_item_key ~ '^[0-9a-f]{64}$'),
  CONSTRAINT opportunity_discovery_items_source_key CHECK (source_key ~ '^[a-z0-9]{4}-[a-z0-9]{4}$'),
  CONSTRAINT opportunity_discovery_items_source_url CHECK (
    left(source_url, 8) = 'https://'
    AND split_part(source_url, '/', 3) = 'www.datos.gov.co'
    AND position('@' IN split_part(source_url, '/', 3)) = 0
  ),
  CONSTRAINT opportunity_discovery_items_metadata CHECK (
    length(trim(title)) BETWEEN 1 AND 200
    AND length(trim(license)) BETWEEN 1 AND 40
    AND length(source_excerpt) <= 600
  ),
  CONSTRAINT opportunity_discovery_items_status CHECK (
    (status = 'pending' AND proposal IS NULL AND error_code IS NULL)
    OR (status = 'processing' AND proposal IS NULL AND error_code IS NULL)
    OR (status = 'needs_review' AND proposal IS NOT NULL AND error_code IS NULL)
    OR (status IN ('blocked_quota', 'timed_out', 'invalid_output') AND error_code IS NOT NULL)
  ),
  CONSTRAINT opportunity_discovery_items_error_code CHECK (
    error_code IS NULL OR error_code ~ '^[A-Z][A-Z0-9_]{0,39}$'
  ),
  CONSTRAINT opportunity_discovery_items_model_times CHECK (
    (model_started_at IS NULL AND model_completed_at IS NULL)
    OR model_started_at IS NOT NULL
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX opportunity_discovery_items_source_edition_idx
  ON opportunity_discovery_items (source_url, edition_identifier)
  WHERE edition_identifier IS NOT NULL;
--> statement-breakpoint
CREATE INDEX opportunity_discovery_items_review_idx
  ON opportunity_discovery_items (status, updated_at);
--> statement-breakpoint
CREATE TABLE opportunity_discovery_search_cache (
  search_key text PRIMARY KEY,
  etag text,
  last_modified text,
  checked_at timestamptz NOT NULL,
  CONSTRAINT opportunity_discovery_search_cache_key CHECK (
    search_key IN ('convocatoria', 'becas', 'subsidio', 'apoyo económico')
  ),
  CONSTRAINT opportunity_discovery_search_cache_validators CHECK (
    (etag IS NULL OR length(etag) <= 512)
    AND (last_modified IS NULL OR length(last_modified) <= 512)
  )
);
