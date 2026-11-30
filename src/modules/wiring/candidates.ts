import {
  setCandidatesPorts,
  type CandidatesPorts,
} from "@intgetion/candidates/ports";

/**
 * Platform implementations of the @intgetion/candidates ports.
 * Imports are lazy: applications, bot, freelance and others import the
 * candidates shim themselves, so static imports would create cycles.
 */
export const candidatesPortsImpl: CandidatesPorts = {
  async normalizeSkill(raw, source) {
    const { normalizeSkill } = await import("@/modules/taxonomy/service");
    return normalizeSkill(raw, source);
  },
  async findContactEmail(candidateId) {
    const { findContactEmail } = await import("@/modules/contacts/service");
    return findContactEmail(candidateId);
  },
  async writeSharedFacts(userId, facts, mode, tx) {
    const { writeSharedFacts } = await import("@/modules/users/service");
    // Same postgres.js client: the profile and shared facts commit together.
    await writeSharedFacts(
      userId,
      facts as Parameters<typeof writeSharedFacts>[1],
      mode,
      tx as Parameters<typeof writeSharedFacts>[3],
    );
  },
  async employerCanSeeCandidate(viewerId, candidateId) {
    const { employerCanSeeCandidate } =
      await import("@/modules/applications/service");
    return employerCanSeeCandidate(viewerId, candidateId);
  },
};

let wired = false;

/** Registers the candidates ports once per process; safe to call repeatedly. */
export function wireCandidates(): void {
  if (wired) return;
  setCandidatesPorts(candidatesPortsImpl);
  wired = true;
}
