// Application tables live in @intgetion/applications. The platform enum
// `application_status` (./enums) stays here; the module's own pgEnum copy is
// not re-exported, so drizzle-kit sees one set. Foreign keys to jobs and users
// stay in the SQL migrations (0009, 0012).
export {
  applications,
  applicationStatusHistory,
  applicationReveals,
} from "@intgetion/applications/db";
