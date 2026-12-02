/**
 * Jobs now lives in @intgetion/jobs. This file re-exports its server-only
 * root, so `@/modules/jobs/service` imports keep working, registers the
 * platform ports on import (see src/modules/wiring/jobs.ts), and adds the
 * functions that stay in the platform.
 */
import { wireJobs } from "@/modules/wiring/jobs";

wireJobs();

export * from "@intgetion/jobs";
export { confirmJobDraft } from "./confirm-draft";
export { submitHireListing } from "./hire-post";
export { runJobsAlert } from "./jobs-alert";
export { findMemberRole } from "@/modules/companies/service";
