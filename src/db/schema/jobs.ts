// Job tables live in @intgetion/jobs. Platform enums (./enums) stay here; the
// module's own pgEnum copies are not re-exported, so drizzle-kit sees one set.
// Foreign keys to companies, users and skills stay in the SQL migrations.
export {
  jobs,
  jobSkills,
  jobLanguages,
  jobStatusHistory,
  jobDrafts,
} from "@intgetion/jobs/db";
