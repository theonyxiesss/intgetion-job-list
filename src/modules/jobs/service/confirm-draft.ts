import { and, eq } from "drizzle-orm";
import { missingJobFormFields, type JobDraft } from "@intgetion/jobs";
import { hireInput } from "@intgetion/jobs/schemas/hire";
import { getDb } from "@/db/client";
import { jobDrafts } from "@/db/schema";
import { HttpError, notFound, unauthenticated } from "@/lib/http";
import { requireActiveUserById } from "@/modules/auth/service";
import { submitHireListing } from "./hire-post";

/**
 * Submits a chat job draft through the hire flow (D494). Kept in the platform:
 * it calls `submitHireListing`, which is platform code, so @intgetion/jobs
 * does not ship it.
 */
export async function confirmJobDraft(
  userId: string | null,
  draftId: string,
  email?: string | null,
) {
  if (!userId) throw unauthenticated();
  const [row] = await getDb()
    .select()
    .from(jobDrafts)
    .where(and(eq(jobDrafts.id, draftId), eq(jobDrafts.userId, userId)))
    .limit(1);
  if (!row) throw notFound();
  if (row.status === "submitted" && row.submittedJobId)
    return { submitted: true as const, jobId: row.submittedJobId };
  if (row.status !== "draft")
    throw new HttpError(
      409,
      "CONFLICT",
      "This job draft is already being submitted",
    );
  const draft = row.draft as JobDraft;
  const parsed = hireInput.safeParse(draft);
  if (!parsed.success) {
    return {
      submitted: false as const,
      needsForm: true as const,
      missingFormRequired: missingJobFormFields(draft),
    };
  }
  const [claimed] = await getDb()
    .update(jobDrafts)
    .set({ status: "submitting", updatedAt: new Date() })
    .where(
      and(
        eq(jobDrafts.id, draftId),
        eq(jobDrafts.userId, userId),
        eq(jobDrafts.status, "draft"),
      ),
    )
    .returning();
  if (!claimed)
    throw new HttpError(
      409,
      "CONFLICT",
      "This job draft is already being submitted",
    );
  try {
    const user = await requireActiveUserById(userId);
    if (!user) throw unauthenticated();
    const job = await submitHireListing(user, email, parsed.data);
    await getDb()
      .update(jobDrafts)
      .set({
        status: "submitted",
        submittedJobId: job.id,
        updatedAt: new Date(),
      })
      .where(and(eq(jobDrafts.id, draftId), eq(jobDrafts.userId, userId)));
    return {
      submitted: true as const,
      jobId: job.id,
      companyId: job.companyId,
      title: job.title,
      status: job.status,
    };
  } catch (error) {
    await getDb()
      .update(jobDrafts)
      .set({ status: "draft", updatedAt: new Date() })
      .where(and(eq(jobDrafts.id, draftId), eq(jobDrafts.userId, userId)));
    throw error;
  }
}
