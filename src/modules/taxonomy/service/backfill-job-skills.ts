import { and, eq, sql } from "drizzle-orm";
import { extractSkillIds } from "@intgetion/taxonomy";
import { getDb } from "@/db/client";
import { jobSkills, jobs, skills, skillsAliases } from "@/db/schema";

// Kept in the platform until the jobs module is integrated (ruling T2): it
// reads `jobs` and writes `job_skills`, which @intgetion/taxonomy does not own.
// After that it switches to the backfill exported by @intgetion/jobs.

/** Every alias of an active skill, as a lookup map (D290). */
async function listActiveSkillAliases(): Promise<Map<string, string>> {
  const rows = await getDb()
    .select({
      alias: skillsAliases.aliasNormalized,
      skillId: skillsAliases.skillId,
    })
    .from(skillsAliases)
    .innerJoin(skills, eq(skills.id, skillsAliases.skillId))
    .where(eq(skills.isActive, true));
  return new Map(rows.map((row) => [row.alias, row.skillId]));
}

/** Published jobs that have no skills yet, oldest first (D290). */
async function listJobsWithoutSkills(
  limit: number,
): Promise<{ id: string; text: string }[]> {
  return getDb()
    .select({
      id: jobs.id,
      text: sql<string>`${jobs.title} || ' ' || ${jobs.description}`,
    })
    .from(jobs)
    .where(
      and(
        eq(jobs.status, "published"),
        sql`not exists (select 1 from public.job_skills js where js.job_id = ${jobs.id})`,
      ),
    )
    .orderBy(jobs.createdAt)
    .limit(limit);
}

/** Attaches the found skills. Weight 2 — guessed from text, not stated (D290). */
async function attachJobSkills(
  jobId: string,
  skillIds: readonly string[],
): Promise<void> {
  if (skillIds.length === 0) return;
  await getDb()
    .insert(jobSkills)
    .values(skillIds.map((skillId) => ({ jobId, skillId, weight: 2 })))
    .onConflictDoNothing();
}

/**
 * Fills in skills for published jobs that have none (D290). Imported jobs
 * arrive without a skill list, which leaves skill pages, filters and the
 * match score blind. Returns how much was done, so a cron can stop early.
 */
export async function backfillJobSkills(
  batch = 200,
): Promise<{ jobs: number; attached: number }> {
  const pending = await listJobsWithoutSkills(batch);
  if (pending.length === 0) return { jobs: 0, attached: 0 };
  const aliases = await listActiveSkillAliases();
  let attached = 0;
  for (const job of pending) {
    const skillIds = extractSkillIds(job.text, aliases);
    if (skillIds.length === 0) continue;
    await attachJobSkills(job.id, skillIds);
    attached += skillIds.length;
  }
  return { jobs: pending.length, attached };
}
