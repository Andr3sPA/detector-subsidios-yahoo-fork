import { sql } from "drizzle-orm";
import { check, pgTable, integer, text, timestamp, primaryKey, index, date, pgEnum, foreignKey, jsonb } from "drizzle-orm/pg-core";
import type { Coverage, OfficialRequirement } from "../services/round-facts";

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
