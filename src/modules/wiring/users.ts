import { setUsersPorts, type UsersPorts } from "@intgetion/users/ports";

/**
 * Platform implementations of the @intgetion/users ports (design 5.5.3).
 * Each port imports its platform service lazily: freelance, ugc, billing and
 * admin-console import the users shim themselves, so static imports would
 * create cycles.
 */
export const usersPortsImpl: UsersPorts = {
  async walletPaymentsInFlight(userId, address) {
    const { walletPaymentsInFlight } =
      await import("@/modules/freelance/service");
    return walletPaymentsInFlight(userId, address);
  },
  async owedWalletRewards(userId) {
    const { owedWalletRewards } = await import("@/modules/ugc/service");
    return owedWalletRewards(userId);
  },
  async isSanctionedAddress(address) {
    const { isSanctionedAddress } = await import("@/modules/billing/service");
    return isSanctionedAddress(address);
  },
  async notifyPlatformOwners(subject, text) {
    const { notifyPlatformOwners } =
      await import("@/modules/admin-console/service");
    await notifyPlatformOwners(subject, text);
  },
  async recordAudit(entry) {
    const { recordAudit } = await import("@/lib/audit");
    await recordAudit(entry);
  },
};

let wired = false;

/** Registers the users ports once per process; safe to call repeatedly. */
export function wireUsers(): void {
  if (wired) return;
  setUsersPorts(usersPortsImpl);
  wired = true;
}
