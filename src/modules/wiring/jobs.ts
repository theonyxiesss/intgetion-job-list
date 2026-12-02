import { setJobsPorts, type JobsPorts } from "@intgetion/jobs/ports";
import type { getDb } from "@/db/client";

/** The module passes a drizzle transaction on the same postgres.js client. */
type Inserter = Pick<ReturnType<typeof getDb>, "insert">;

const ALIAS_TTL_MS = 5 * 60_000;
let aliasCache: { map: Map<string, string>; at: number } | null = null;

/**
 * Every alias of an active skill (D290). The jobs backfill asks once per job,
 * so the map is cached for a few minutes instead of reloaded each time.
 */
async function activeSkillAliases(): Promise<Map<string, string>> {
  if (aliasCache && Date.now() - aliasCache.at < ALIAS_TTL_MS)
    return aliasCache.map;
  const [{ eq }, { getDb }, { skills, skillsAliases }] = await Promise.all([
    import("drizzle-orm"),
    import("@/db/client"),
    import("@/db/schema"),
  ]);
  const rows = await getDb()
    .select({
      alias: skillsAliases.aliasNormalized,
      skillId: skillsAliases.skillId,
    })
    .from(skillsAliases)
    .innerJoin(skills, eq(skills.id, skillsAliases.skillId))
    .where(eq(skills.isActive, true));
  const map = new Map(rows.map((row) => [row.alias, row.skillId]));
  aliasCache = { map, at: Date.now() };
  return map;
}

/** Test hook: forget the cached alias map. */
export function resetJobsAliasCache(): void {
  aliasCache = null;
}

/**
 * Platform implementations of the @intgetion/jobs ports.
 * Imports are lazy: matching, applications, billing, bot and others import
 * the jobs shim themselves, so static imports would create cycles.
 */
export const jobsPortsImpl: JobsPorts = {
  async activeUser(userId) {
    const { requireActiveUserById } = await import("@/modules/auth/service");
    const user = await requireActiveUserById(userId);
    return user ? { id: user.id, platformRole: user.platformRole } : null;
  },
  async rateLimit(bucket, key) {
    const { enforceRateLimit } = await import("@/lib/rate-limit");
    await enforceRateLimit(
      bucket as Parameters<typeof enforceRateLimit>[0],
      key,
    );
  },
  async enqueueModeration(input, tx) {
    const { moderationQueue } = await import("@/db/schema");
    // Inside the job transaction: the queue row commits with the job.
    const db: Inserter =
      (tx as Inserter | undefined) ?? (await import("@/db/client")).getDb();
    await db.insert(moderationQueue).values({
      entityType: input.entityType,
      entityId: input.entityId,
      reason: input.reason,
      riskFlags: input.riskFlags as never,
    });
  },
  async normalizeSkill(raw, source) {
    const { normalizeSkill } = await import("@/modules/taxonomy/service");
    return normalizeSkill(raw, source);
  },
  async extractSkillIds(text) {
    const { extractSkillIds } = await import("@intgetion/taxonomy");
    return extractSkillIds(text, await activeSkillAliases());
  },
  async findMemberRole(companyId, userId) {
    const { findMemberRole } = await import("@/modules/companies/service");
    return findMemberRole(companyId, userId);
  },
  async companiesForUser(userId) {
    const { getCompaniesForUser } = await import("@/modules/companies/service");
    return getCompaniesForUser(userId);
  },
  async promotedHireJobIds() {
    const { promotedHireJobIds } = await import("@/modules/billing/service");
    return promotedHireJobIds();
  },
  async companyHasActiveTeam(companyId) {
    const { companyHasActiveTeam } = await import("@/modules/billing/service");
    return companyHasActiveTeam(companyId);
  },
  async activeCandidateIds(jobId) {
    const { listActiveCandidateIds } =
      await import("@/modules/applications/service");
    return listActiveCandidateIds(jobId);
  },
  async enqueueMatchJob(jobId) {
    const { enqueueMatchJob } = await import("@/modules/matching/service");
    await enqueueMatchJob(jobId);
  },
  async notify(type, recipientIds, payload) {
    const { safeNotify } = await import("@/modules/notifications/service");
    await safeNotify(
      type as Parameters<typeof safeNotify>[0],
      recipientIds as Parameters<typeof safeNotify>[1],
      payload as Parameters<typeof safeNotify>[2],
    );
  },
  async submitToIndexNow(paths) {
    const { submitToIndexNow } = await import("@/modules/seo/indexnow");
    await submitToIndexNow(paths);
  },
};

let wired = false;

/** Registers the jobs ports once per process; safe to call repeatedly. */
export function wireJobs(): void {
  if (wired) return;
  setJobsPorts(jobsPortsImpl);
  wired = true;
}
