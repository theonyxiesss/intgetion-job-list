// Skills tables are owned by @intgetion/taxonomy; the platform schema only
// re-exports them so the typed getDb() and the FKs in candidates/jobs see them.
// The moderation_status enum stays in ./enums (the module keeps its own copy).
export {
  skills,
  skillsAliases,
  skillSuggestions,
} from "@intgetion/taxonomy/db";
