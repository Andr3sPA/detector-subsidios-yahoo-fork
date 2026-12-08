ALTER TABLE opportunity_discovery_search_cache
  DROP CONSTRAINT opportunity_discovery_search_cache_key;
--> statement-breakpoint
ALTER TABLE opportunity_discovery_search_cache
  ADD CONSTRAINT opportunity_discovery_search_cache_key CHECK (
    search_key IN (
      'convocatoria',
      'becas',
      'subsidio',
      'apoyo económico',
      'capital semilla',
      'estímulos culturales',
      'formación gratuita'
    )
  );
