import {
  setApplicationsPorts,
  type ApplicationsPorts,
} from "@intgetion/applications/ports";

/**
 * Platform implementations of the @intgetion/applications ports.
 * Imports are lazy: candidates, jobs, bot and others import the applications
 * shim themselves, so static imports would create cycles.
 */
export const applicationsPortsImpl: ApplicationsPorts = {
  async getOwnCandidate(candidateId) {
    const { getOwnCandidate } = await import("@/modules/candidates/service");
    return getOwnCandidate(candidateId);
  },
  async findContactEmail(candidateId) {
    const { findContactEmail } = await import("@/modules/contacts/service");
    return findContactEmail(candidateId);
  },
  async getOwnContacts(candidateId) {
    const { getOwnContacts } = await import("@/modules/contacts/service");
    return getOwnContacts(candidateId);
  },
  async findMemberRole(companyId, userId) {
    const { findMemberRole } = await import("@/modules/companies/service");
    return findMemberRole(companyId, userId);
  },
  async listMemberUserIds(companyId, roles) {
    const { listMemberUserIds } = await import("@/modules/companies/service");
    return listMemberUserIds(
      companyId,
      roles as Parameters<typeof listMemberUserIds>[1],
    );
  },
  async notify(type, recipientIds, payload) {
    const { safeNotify } = await import("@/modules/notifications/service");
    await safeNotify(
      type as Parameters<typeof safeNotify>[0],
      recipientIds as Parameters<typeof safeNotify>[1],
      payload as Parameters<typeof safeNotify>[2],
    );
  },
  async recordAudit(entry) {
    const { recordAudit } = await import("@/lib/audit");
    await recordAudit(entry);
  },
  async rateLimit(bucket, key) {
    const { enforceRateLimit } = await import("@/lib/rate-limit");
    await enforceRateLimit(
      bucket as Parameters<typeof enforceRateLimit>[0],
      key,
    );
  },
};

let wired = false;

/** Registers the applications ports once per process; safe to call repeatedly. */
export function wireApplications(): void {
  if (wired) return;
  setApplicationsPorts(applicationsPortsImpl);
  wired = true;
}
