ALTER TABLE opportunity_discovery_items
  DROP CONSTRAINT opportunity_discovery_items_source_key;
--> statement-breakpoint
ALTER TABLE opportunity_discovery_items
  DROP CONSTRAINT opportunity_discovery_items_source_url;
--> statement-breakpoint
ALTER TABLE opportunity_discovery_items
  DROP CONSTRAINT opportunity_discovery_items_metadata;
--> statement-breakpoint
ALTER TABLE opportunity_discovery_items
  ADD CONSTRAINT opportunity_discovery_items_source_key CHECK (
    source_key ~ '^[a-z0-9][a-z0-9-]{0,39}$'
  );
--> statement-breakpoint
ALTER TABLE opportunity_discovery_items
  ADD CONSTRAINT opportunity_discovery_items_source_url CHECK (
    left(source_url, 8) = 'https://'
    AND split_part(source_url, '/', 3) IN ('www.datos.gov.co', 'prosperidadsocial.gov.co')
    AND position('@' IN split_part(source_url, '/', 3)) = 0
  );
--> statement-breakpoint
ALTER TABLE opportunity_discovery_items
  ADD CONSTRAINT opportunity_discovery_items_metadata CHECK (
    length(trim(title)) BETWEEN 1 AND 200
    AND length(trim(license)) BETWEEN 1 AND 40
    AND length(source_excerpt) <= 2000
  );
--> statement-breakpoint
UPDATE opportunity_discovery_items
SET proposal = proposal || jsonb_build_object(
  'candidateClass', 'unclear',
  'programMode', 'unknown',
  'applicationStatus', 'unknown',
  'sourceDate', null
),
is_complete = false
WHERE proposal IS NOT NULL;
