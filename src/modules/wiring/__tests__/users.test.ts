import { describe, expect, it, vi } from "vitest";

vi.mock("@/modules/freelance/service", () => ({
  walletPaymentsInFlight: vi.fn(async () => ({
    openPayments: 1,
    unpaidOrders: 2,
  })),
}));
vi.mock("@/modules/ugc/service", () => ({
  owedWalletRewards: vi.fn(async () => 3),
}));
vi.mock("@/modules/billing/service", () => ({
  isSanctionedAddress: vi.fn(async () => false),
}));
vi.mock("@/modules/admin-console/service", () => ({
  notifyPlatformOwners: vi.fn(async () => undefined),
}));
vi.mock("@/lib/audit", () => ({ recordAudit: vi.fn(async () => undefined) }));

describe("users ports wiring", () => {
  it("is registered by importing the users shim", async () => {
    await import("@/modules/users/service");
    const { usersPorts } = await import("@intgetion/users/ports");
    const ports = usersPorts();
    const address = "0x0000000000000000000000000000000000000001";

    await expect(ports.walletPaymentsInFlight("u1", address)).resolves.toEqual({
      openPayments: 1,
      unpaidOrders: 2,
    });
    await expect(ports.owedWalletRewards("u1")).resolves.toBe(3);
    await expect(ports.isSanctionedAddress(address)).resolves.toBe(false);
    await expect(
      ports.notifyPlatformOwners("subject", "text"),
    ).resolves.toBeUndefined();
    await expect(
      ports.recordAudit({
        actorId: "u1",
        action: "account.wallet_link",
        entityType: "user_wallet",
      }),
    ).resolves.toBeUndefined();

    const audit = await import("@/lib/audit");
    expect(audit.recordAudit).toHaveBeenCalledOnce();
  });

  it("can be wired again without error", async () => {
    const { wireUsers } = await import("@/modules/wiring/users");
    expect(() => wireUsers()).not.toThrow();
  });
});
