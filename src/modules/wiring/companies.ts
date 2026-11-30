import {
  setCompaniesPorts,
  type CompaniesPorts,
} from "@intgetion/companies/ports";
import type { getDb } from "@/db/client";

/** The module passes a drizzle transaction on the same postgres.js client. */
type Inserter = Pick<ReturnType<typeof getDb>, "insert">;

const LOGO_BUCKET = "company-logos";

async function logoClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) return null;
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Platform implementations of the @intgetion/companies ports (design 5.5.3).
 * Imports are lazy: moderation, admin, notifications and others import the
 * companies shim themselves, so static imports would create cycles.
 */
export const companiesPortsImpl: CompaniesPorts = {
  async recordAudit(entry) {
    const { recordAudit } = await import("@/lib/audit");
    await recordAudit(entry);
  },
  async rateLimit(bucket, key, policy) {
    const { enforceRateLimit, hit, rateKey, rateRules, retryAfterSeconds } =
      await import("@/lib/rate-limit");
    if (policy) {
      // Module-local limit (engagementBrief): same key shape as before.
      const count = await hit(rateKey(bucket, key), policy);
      if (count > policy.limit) {
        const { rateLimited } = await import("@/lib/http");
        throw rateLimited(retryAfterSeconds(new Date(), policy));
      }
      return;
    }
    if (!(bucket in rateRules))
      throw new Error(`Unknown rate limit bucket: ${bucket}`);
    await enforceRateLimit(bucket as keyof typeof rateRules, key);
  },
  async notify(type, recipientIds, payload) {
    const { safeNotify } = await import("@/modules/notifications/service");
    await safeNotify(
      type as Parameters<typeof safeNotify>[0],
      recipientIds,
      payload,
    );
  },
  async enqueueModeration(input, tx) {
    const { moderationQueue } = await import("@/db/schema/companies");
    const db =
      (tx as Inserter | undefined) ?? (await import("@/db/client")).getDb();
    await db.insert(moderationQueue).values({
      entityType: input.entityType,
      entityId: input.entityId,
      reason: input.reason,
      riskFlags: input.riskFlags,
    });
  },
  async uploadLogo(path, bytes, contentType) {
    const { HttpError } = await import("@/lib/http");
    const supabase = await logoClient();
    if (!supabase)
      throw new HttpError(
        503,
        "STORAGE_UNAVAILABLE",
        "Company logo storage is not configured",
      );
    const { data, error } = await supabase.storage
      .from(LOGO_BUCKET)
      .upload(path, bytes, { contentType, upsert: false });
    if (error)
      throw new HttpError(
        502,
        "STORAGE_ERROR",
        "Could not upload company logo",
      );
    return data.path;
  },
  async downloadLogo(path) {
    const supabase = await logoClient();
    if (!supabase) return null;
    const { data, error } = await supabase.storage
      .from(LOGO_BUCKET)
      .download(path);
    if (error || !data) return null;
    return Buffer.from(await data.arrayBuffer());
  },
};

let wired = false;

/** Registers the companies ports once per process; safe to call repeatedly. */
export function wireCompanies(): void {
  if (wired) return;
  setCompaniesPorts(companiesPortsImpl);
  wired = true;
}
