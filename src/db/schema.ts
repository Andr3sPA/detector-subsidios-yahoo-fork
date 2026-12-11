import { sql } from "drizzle-orm";
import { check, pgTable, bigint, integer, text, timestamp, primaryKey, index, uniqueIndex, date, pgEnum, foreignKey, jsonb, boolean } from "drizzle-orm/pg-core";
import type { Coverage, OfficialRequirement, OfficialStatusObservation } from "../services/round-facts";

export const governmentEntities = pgTable("government_entities", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  officialUrl: text("official_url").notNull(),
});

export const dataSources = pgTable("data_sources", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  entityId: integer("entity_id").notNull().references(() => governmentEntities.id),
  canonicalUrl: text("canonical_url").notNull().unique(),
  format: text("format").notNull(),
  license: text("license"),
  lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }),
}, (table) => [index("data_sources_entity_idx").on(table.entityId)]);

export const programs = pgTable("programs", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  entityId: integer("entity_id").notNull().references(() => governmentEntities.id),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
}, (table) => [index("programs_entity_idx").on(table.entityId)]);

export const programSources = pgTable("program_sources", {
  programId: integer("program_id").notNull().references(() => programs.id),
  sourceId: integer("source_id").notNull().references(() => dataSources.id),
  externalId: text("external_id").notNull(),
  officialUrl: text("official_url").notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull(),
}, (table) => [
  primaryKey({ name: "program_sources_pk", columns: [table.sourceId, table.externalId] }),
  index("program_sources_program_idx").on(table.programId),
]);

export const programBenefitType = pgEnum("program_benefit_type", ["forgivable_credit", "financing", "free_training", "subsidy"]);

export const programRounds = pgTable("program_rounds", {
  programId: integer("program_id").notNull().references(() => programs.id),
  edition: text("edition").notNull(),
  sourceId: integer("source_id").notNull().references(() => dataSources.id),
  opensOn: date("opens_on").notNull(),
  opensAt: timestamp("opens_at", { withTimezone: true }),
  closesAt: timestamp("closes_at", { withTimezone: true }),
  closesOn: date("closes_on"),
  publishedOn: date("published_on").notNull(),
  benefitType: programBenefitType("benefit_type"),
}, (table) => [
  primaryKey({ name: "program_rounds_pk", columns: [table.programId, table.edition] }),
  index("program_rounds_source_idx").on(table.sourceId),
  check("program_rounds_open_day", sql`${table.opensAt} is null or (${table.opensAt} at time zone 'America/Bogota')::date = ${table.opensOn}`),
  check("program_rounds_close_precision", sql`(${table.closesAt} is null) <> (${table.closesOn} is null)`),
]);

export const programRoundVersions = pgTable("program_round_versions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  programId: integer("program_id").notNull(),
  edition: text("edition").notNull(),
  sourceId: integer("source_id").notNull().references(() => dataSources.id),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  opensOn: date("opens_on").notNull(),
  opensAt: timestamp("opens_at", { withTimezone: true }),
  closesAt: timestamp("closes_at", { withTimezone: true }),
  closesOn: date("closes_on"),
  publishedOn: date("published_on").notNull(),
  benefitType: programBenefitType("benefit_type"),
}, (table) => [
  foreignKey({
    name: "program_round_versions_round_fk",
    columns: [table.programId, table.edition],
    foreignColumns: [programRounds.programId, programRounds.edition],
  }),
  index("program_round_versions_round_idx").on(table.programId, table.edition, table.id),
  check("program_round_versions_open_day", sql`${table.opensAt} is null or (${table.opensAt} at time zone 'America/Bogota')::date = ${table.opensOn}`),
  check("program_round_versions_close_precision", sql`(${table.closesAt} is null) <> (${table.closesOn} is null)`),
]);

export const programRoundStatusObservations = pgTable("program_round_status_observations", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  programId: integer("program_id").notNull(),
  edition: text("edition").notNull(),
  observedOn: date("observed_on").notNull(),
  status: text("status").$type<OfficialStatusObservation["status"]>().notNull(),
  note: text("note").notNull(),
  sourceUrl: text("source_url").notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  foreignKey({
    name: "program_round_status_observations_round_fk",
    columns: [table.programId, table.edition],
    foreignColumns: [programRounds.programId, programRounds.edition],
  }),
  uniqueIndex("program_round_status_observations_identity_idx")
    .on(table.programId, table.edition, table.observedOn, table.sourceUrl),
  index("program_round_status_observations_history_idx")
    .on(table.programId, table.edition, table.observedOn, table.id),
  check("program_round_status_observations_status", sql`${table.status} in ('open', 'closed', 'unavailable')`),
  check("program_round_status_observations_note", sql`length(trim(${table.note})) > 0`),
  check("program_round_status_observations_source_url", sql`
    left(${table.sourceUrl}, 8) = 'https://'
    and length(split_part(${table.sourceUrl}, '/', 3)) > 0
    and position('@' in split_part(${table.sourceUrl}, '/', 3)) = 0
  `),
]);

export const programRoundCoverageVersions = pgTable("program_round_coverage_versions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  programId: integer("program_id").notNull(),
  edition: text("edition").notNull(),
  sourceId: integer("source_id").notNull().references(() => dataSources.id),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  coverage: jsonb("coverage").$type<Coverage[]>().notNull(),
}, (table) => [
  foreignKey({
    name: "program_round_coverage_versions_round_fk",
    columns: [table.programId, table.edition],
    foreignColumns: [programRounds.programId, programRounds.edition],
  }),
  index("program_round_coverage_versions_round_idx").on(table.programId, table.edition, table.id),
  check("program_round_coverage_versions_array", sql`jsonb_typeof(${table.coverage}) = 'array' and jsonb_array_length(${table.coverage}) > 0`),
]);

export const programRoundFinancingVersions = pgTable("program_round_financing_versions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  programId: integer("program_id").notNull(),
  edition: text("edition").notNull(),
  sourceId: integer("source_id").notNull().references(() => dataSources.id),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  financingText: text("financing_text").notNull(),
}, (table) => [
  foreignKey({
    name: "program_round_financing_versions_round_fk",
    columns: [table.programId, table.edition],
    foreignColumns: [programRounds.programId, programRounds.edition],
  }),
  index("program_round_financing_versions_round_idx").on(table.programId, table.edition, table.id),
  check("program_round_financing_versions_text", sql`length(trim(${table.financingText})) > 0`),
]);

export const programRoundRequirementVersions = pgTable("program_round_requirement_versions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  programId: integer("program_id").notNull(),
  edition: text("edition").notNull(),
  sourceId: integer("source_id").notNull().references(() => dataSources.id),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  requirements: jsonb("requirements").$type<OfficialRequirement[]>().notNull(),
}, (table) => [
  foreignKey({
    name: "program_round_requirement_versions_round_fk",
    columns: [table.programId, table.edition],
    foreignColumns: [programRounds.programId, programRounds.edition],
  }),
  index("program_round_requirement_versions_round_idx").on(table.programId, table.edition, table.id),
  check("program_round_requirement_versions_array", sql`jsonb_typeof(${table.requirements}) = 'array'`),
]);

export const syncJobStatus = pgEnum("sync_job_status", ["running", "completed", "failed"]);

export const syncJobs = pgTable("sync_jobs", {
  id: text("id").primaryKey(),
  sourceId: integer("source_id").notNull().references(() => dataSources.id),
  status: syncJobStatus("status").notNull().default("running"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  errorCode: text("error_code"),
}, (table) => [
  index("sync_jobs_source_started_idx").on(table.sourceId, table.startedAt),
  uniqueIndex("sync_jobs_one_running_per_source_idx")
    .on(table.sourceId)
    .where(sql`${table.status} = 'running'`),
  check("sync_jobs_terminal_state", sql`
    (${table.status} = 'running' and ${table.completedAt} is null and ${table.errorCode} is null)
    or (${table.status} = 'completed' and ${table.completedAt} is not null and ${table.errorCode} is null)
    or (${table.status} = 'failed' and ${table.completedAt} is not null and ${table.errorCode} is not null)
  `),
  check("sync_jobs_error_code", sql`${table.errorCode} is null or ${table.errorCode} ~ '^[A-Z][A-Z0-9_]{0,39}$'`),
]);

export const syncCheckpoints = pgTable("sync_checkpoints", {
  sourceId: integer("source_id").primaryKey().references(() => dataSources.id),
  jobId: text("job_id").notNull().references(() => syncJobs.id),
  lastPageOffset: integer("last_page_offset").notNull(),
  nextOffset: integer("next_offset"),
  isComplete: boolean("is_complete").notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull(),
}, (table) => [
  check("sync_checkpoints_offsets", sql`
    ${table.lastPageOffset} >= 0 and (${table.nextOffset} is null or ${table.nextOffset} >= 0)
  `),
  check("sync_checkpoints_completion", sql`${table.isComplete} = (${table.nextOffset} is null)`),
]);

export const sourceRecordVersions = pgTable("source_record_versions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  sourceId: integer("source_id").notNull().references(() => dataSources.id),
  externalId: text("external_id").notNull(),
  changeType: text("change_type").$type<"new" | "changed">().notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull(),
  snapshot: jsonb("snapshot").$type<Record<string, string | number | null>>().notNull(),
}, (table) => [
  uniqueIndex("source_record_versions_once_per_verification_idx")
    .on(table.sourceId, table.externalId, table.verifiedAt),
  index("source_record_versions_history_idx").on(table.sourceId, table.externalId, table.id),
  check("source_record_versions_change_type", sql`${table.changeType} in ('new', 'changed')`),
  check("source_record_versions_identity", sql`length(trim(${table.externalId})) > 0`),
  check("source_record_versions_snapshot", sql`jsonb_typeof(${table.snapshot}) = 'object'`),
]);

export const suitProcedureRecords = pgTable("suit_procedure_records", {
  sourceId: integer("source_id").notNull().references(() => dataSources.id),
  procedureNumber: text("procedure_number").notNull(),
  externalId: text("external_id").notNull(),
  title: text("title").notNull(),
  entity: text("entity").notNull(),
  sourceUpdatedAt: text("source_updated_at"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull(),
}, (table) => [
  primaryKey({ name: "suit_procedure_records_pk", columns: [table.sourceId, table.procedureNumber] }),
  uniqueIndex("suit_procedure_records_external_idx").on(table.sourceId, table.externalId),
  check("suit_procedure_records_identity", sql`length(trim(${table.procedureNumber})) > 0 and length(trim(${table.externalId})) > 0`),
]);

export const minviviendaAssignmentRecords = pgTable("minvivienda_assignment_records", {
  sourceId: integer("source_id").notNull().references(() => dataSources.id),
  externalId: text("external_id").notNull(),
  municipality: text("municipality").notNull(),
  municipalityCode: text("municipality_code").notNull(),
  department: text("department").notNull(),
  departmentCode: text("department_code").notNull(),
  assignedYear: integer("assigned_year").notNull(),
  providerStatus: text("provider_status").notNull(),
  program: text("program").notNull(),
  households: bigint("households", { mode: "number" }).notNull(),
  assignedValue: bigint("assigned_value", { mode: "number" }).notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull(),
}, (table) => [
  primaryKey({
    name: "minvivienda_assignment_records_pk",
    columns: [table.sourceId, table.externalId],
  }),
  check("minvivienda_assignment_records_year", sql`${table.assignedYear} between 2003 and 2100`),
  check("minvivienda_assignment_records_counts", sql`${table.households} >= 0 and ${table.assignedValue} >= 0`),
]);

export const inderOfferRecords = pgTable("inder_offer_records", {
  sourceId: integer("source_id").notNull().references(() => dataSources.id),
  offerId: text("offer_id").notNull(),
  socrataRowId: text("socrata_row_id").notNull(),
  offerCode: text("offer_code").notNull(),
  project: text("project").notNull(),
  strategy: text("strategy"),
  activityStartsOn: date("activity_starts_on"),
  activityEndsOn: date("activity_ends_on"),
  providerStatus: text("provider_status"),
  discipline: text("discipline"),
  comuna: text("comuna"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull(),
}, (table) => [
  primaryKey({ name: "inder_offer_records_pk", columns: [table.sourceId, table.offerId] }),
  uniqueIndex("inder_offer_records_socrata_row_idx").on(table.sourceId, table.socrataRowId),
  check("inder_offer_records_identity", sql`
    length(trim(${table.offerId})) > 0 and length(trim(${table.socrataRowId})) > 0
    and length(trim(${table.offerCode})) > 0 and length(trim(${table.project})) > 0
  `),
  check("inder_offer_records_activity_dates", sql`
    ${table.activityStartsOn} is null or ${table.activityEndsOn} is null
    or ${table.activityEndsOn} >= ${table.activityStartsOn}
  `),
]);

export const inderOfferVersions = pgTable("inder_offer_versions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  sourceId: integer("source_id").notNull().references(() => dataSources.id),
  offerId: text("offer_id").notNull(),
  changeType: text("change_type").$type<"new" | "changed">().notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull(),
  snapshot: jsonb("snapshot").$type<Record<string, string | number | null>>().notNull(),
}, (table) => [
  uniqueIndex("inder_offer_versions_once_per_verification_idx")
    .on(table.sourceId, table.offerId, table.verifiedAt),
  index("inder_offer_versions_history_idx").on(table.sourceId, table.offerId, table.id),
  check("inder_offer_versions_change_type", sql`${table.changeType} in ('new', 'changed')`),
  check("inder_offer_versions_identity", sql`length(trim(${table.offerId})) > 0`),
  check("inder_offer_versions_snapshot", sql`jsonb_typeof(${table.snapshot}) = 'object'`),
]);

export const sourceMonitorState = pgTable("source_monitor_state", {
  sourceKey: text("source_key").primaryKey(),
  canonicalUrl: text("canonical_url").notNull().unique(),
  httpStatus: integer("http_status"),
  observedAt: timestamp("observed_at", { withTimezone: true }).notNull(),
  etag: text("etag"),
  lastModified: text("last_modified"),
  contentHash: text("content_hash"),
  needsReview: boolean("needs_review").notNull().default(false),
  lastChangeAt: timestamp("last_change_at", { withTimezone: true }),
}, (table) => [
  check("source_monitor_state_key", sql`${table.sourceKey} ~ '^[a-z0-9]{4}-[a-z0-9]{4}$'`),
  check("source_monitor_state_http_status", sql`${table.httpStatus} is null or ${table.httpStatus} between 100 and 599`),
  check("source_monitor_state_hash", sql`${table.contentHash} is null or ${table.contentHash} ~ '^[0-9a-f]{64}$'`),
  check("source_monitor_state_review_time", sql`not ${table.needsReview} or ${table.lastChangeAt} is not null`),
]);

export const sourceMonitorReviews = pgTable("source_monitor_reviews", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  sourceKey: text("source_key").notNull(),
  decision: text("decision").notNull(),
  note: text("note").notNull(),
  reviewedBy: text("reviewed_by").notNull(),
  workflowRunId: text("workflow_run_id").notNull().unique(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  foreignKey({
    name: "source_monitor_reviews_source_fk",
    columns: [table.sourceKey],
    foreignColumns: [sourceMonitorState.sourceKey],
  }),
  index("source_monitor_reviews_history_idx").on(table.sourceKey, table.reviewedAt, table.id),
  check("source_monitor_reviews_decision", sql`${table.decision} in ('no_catalog_change', 'follow_up_required')`),
  check("source_monitor_reviews_note", sql`length(trim(${table.note})) between 1 and 500`),
  check("source_monitor_reviews_reviewer", sql`${table.reviewedBy} ~ '^[A-Za-z0-9]([A-Za-z0-9-]{0,37}[A-Za-z0-9])?$'`),
  check("source_monitor_reviews_run_id", sql`${table.workflowRunId} ~ '^[0-9]{1,20}$'`),
]);

export const opportunityDiscoveryRunStatus = pgEnum("opportunity_discovery_run_status", [
  "running", "completed", "blocked_quota", "failed",
]);

export const opportunityDiscoveryState = pgTable("opportunity_discovery_state", {
  id: text("id").primaryKey(),
  lastStartedAt: timestamp("last_started_at", { withTimezone: true }),
  leaseToken: text("lease_token"),
  leaseUntil: timestamp("lease_until", { withTimezone: true }),
  status: opportunityDiscoveryRunStatus("status"),
  errorCode: text("error_code"),
}, (table) => [
  check("opportunity_discovery_state_singleton", sql`${table.id} = 'global'`),
  check("opportunity_discovery_state_lease", sql`
    (${table.leaseToken} is null and ${table.leaseUntil} is null)
    or (${table.leaseToken} is not null and ${table.leaseUntil} is not null)
  `),
  check("opportunity_discovery_state_status", sql`
    (${table.status} = 'running' and ${table.leaseToken} is not null and ${table.errorCode} is null)
    or (${table.status} = 'completed' and ${table.leaseToken} is null and ${table.errorCode} is null)
    or (${table.status} in ('blocked_quota', 'failed')
      and ${table.leaseToken} is null and ${table.errorCode} is not null)
    or (${table.status} is null and ${table.leaseToken} is null and ${table.errorCode} is null)
  `),
  check("opportunity_discovery_state_error_code", sql`
    ${table.errorCode} is null or ${table.errorCode} ~ '^[A-Z][A-Z0-9_]{0,39}$'
  `),
]);

export const opportunityDiscoveryItemStatus = pgEnum("opportunity_discovery_item_status", [
  "pending", "processing", "needs_review", "blocked_quota", "timed_out", "invalid_output",
]);

export const opportunityDiscoveryItems = pgTable("opportunity_discovery_items", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  sourceItemKey: text("source_item_key").notNull().unique(),
  sourceKey: text("source_key").notNull(),
  sourceUrl: text("source_url").notNull(),
  title: text("title").notNull(),
  license: text("license").notNull(),
  sourceExcerpt: text("source_excerpt").notNull(),
  status: opportunityDiscoveryItemStatus("status").notNull().default("pending"),
  proposal: jsonb("proposal").$type<Record<string, unknown> | null>(),
  editionIdentifier: text("edition_identifier"),
  isComplete: boolean("is_complete").notNull().default(false),
  errorCode: text("error_code"),
  checkpointAt: timestamp("checkpoint_at", { withTimezone: true }).notNull(),
  modelStartedAt: timestamp("model_started_at", { withTimezone: true }),
  modelCompletedAt: timestamp("model_completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("opportunity_discovery_items_source_edition_idx")
    .on(table.sourceUrl, table.editionIdentifier)
    .where(sql`${table.editionIdentifier} is not null`),
  index("opportunity_discovery_items_review_idx").on(table.status, table.updatedAt),
  check("opportunity_discovery_items_key", sql`${table.sourceItemKey} ~ '^[0-9a-f]{64}$'`),
  check("opportunity_discovery_items_source_key", sql`${table.sourceKey} ~ '^[a-z0-9][a-z0-9-]{0,39}$'`),
  check("opportunity_discovery_items_source_url", sql`
    left(${table.sourceUrl}, 8) = 'https://'
    and split_part(${table.sourceUrl}, '/', 3) in ('www.datos.gov.co', 'prosperidadsocial.gov.co')
    and position('@' in split_part(${table.sourceUrl}, '/', 3)) = 0
  `),
  check("opportunity_discovery_items_metadata", sql`
    length(trim(${table.title})) between 1 and 200
    and length(trim(${table.license})) between 1 and 40
    and length(${table.sourceExcerpt}) <= 2000
  `),
  check("opportunity_discovery_items_status", sql`
    (${table.status} = 'pending' and ${table.proposal} is null and ${table.errorCode} is null)
    or (${table.status} = 'processing' and ${table.proposal} is null and ${table.errorCode} is null)
    or (${table.status} = 'needs_review' and ${table.proposal} is not null and ${table.errorCode} is null)
    or (${table.status} in ('blocked_quota', 'timed_out', 'invalid_output')
      and ${table.errorCode} is not null)
  `),
  check("opportunity_discovery_items_error_code", sql`
    ${table.errorCode} is null or ${table.errorCode} ~ '^[A-Z][A-Z0-9_]{0,39}$'
  `),
  check("opportunity_discovery_items_model_times", sql`
    (${table.modelStartedAt} is null and ${table.modelCompletedAt} is null)
    or ${table.modelStartedAt} is not null
  `),
]);

export const opportunityDiscoverySearchCache = pgTable("opportunity_discovery_search_cache", {
  searchKey: text("search_key").primaryKey(),
  etag: text("etag"),
  lastModified: text("last_modified"),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
}, (table) => [
  check("opportunity_discovery_search_cache_key", sql`
    ${table.searchKey} in ('convocatoria', 'becas', 'subsidio', 'apoyo económico', 'capital semilla', 'estímulos culturales', 'formación gratuita')
  `),
  check("opportunity_discovery_search_cache_validators", sql`
    (${table.etag} is null or length(${table.etag}) <= 512)
    and (${table.lastModified} is null or length(${table.lastModified}) <= 512)
  `),
]);
