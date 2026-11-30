/**
 * Taxonomy now lives in @intgetion/taxonomy. This file re-exports the parts of
 * its server-only root that the platform uses, so `@/modules/taxonomy/service`
 * imports keep working. Client code must import `@intgetion/taxonomy/catalog`
 * (or `@/config/markers`) instead.
 */
export type {
  NormalizeSkillResult,
  SkillCatalogStats,
  SkillCategory,
  SkillSource,
  SkillSuggestionDto,
} from "@intgetion/taxonomy";
export {
  SKILL_CATEGORIES,
  SKILL_SIMILARITY_THRESHOLD,
  countPendingSkillSuggestions,
  getSkillCatalogStats,
  listActiveSkills,
  listSkillSuggestions,
  mapSkillSuggestion,
  matchSkillSlug,
  normalizeSkill,
  normalizeSkillText,
  rejectSkillSuggestion,
  seedSkills,
  skillCategorySchema,
  skillSourceSchema,
  toAliasNormalized,
} from "@intgetion/taxonomy";
