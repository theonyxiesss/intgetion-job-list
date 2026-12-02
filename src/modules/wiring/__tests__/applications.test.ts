import { describe, expect, it, vi } from "vitest";

vi.mock("@/modules/candidates/service", () => ({
  getOwnCandidate: vi.fn(async () => ({ id: "c1" })),
}));
vi.mock("@/modules/contacts/service", () => ({
  findContactEmail: vi.fn(async () => "a@example.com"),
  getOwnContacts: vi.fn(async () => ({ email: "a@example.com" })),
}));
vi.mock("@/modules/companies/service", () => ({
  findMemberRole: vi.fn(async () => "owner"),
  listMemberUserIds: vi.fn(async () => ["u1", "u2"]),
}));
vi.mock("@/modules/notifications/service", () => ({
  safeNotify: vi.fn(async () => {}),
}));
vi.mock("@/lib/audit", () => ({
  recordAudit: vi.fn(async () => {}),
}));
vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: vi.fn(async () => {}),
}));

describe("applications ports wiring", () => {
  it("is registered by importing the applications shim", async () => {
    await import("@/modules/applications/service");
    const { applicationsPorts } = await import("@intgetion/applications/ports");
    const ports = applicationsPorts();

    await expect(ports.getOwnCandidate("c1")).resolves.toEqual({ id: "c1" });
    await expect(ports.findContactEmail("c1")).resolves.toBe("a@example.com");
    await expect(ports.getOwnContacts("c1")).resolves.toEqual({
      email: "a@example.com",
    });
    await expect(ports.findMemberRole("co1", "u1")).resolves.toBe("owner");
    await expect(ports.listMemberUserIds("co1", ["owner"])).resolves.toEqual([
      "u1",
      "u2",
    ]);
    await ports.notify("application_received", ["u1"], { a: 1 });
    const entry = { actorId: "u1", action: "x", entityType: "application" };
    await ports.recordAudit(entry);
    await ports.rateLimit("apply", "u1");

    const candidates = await import("@/modules/candidates/service");
    const contacts = await import("@/modules/contacts/service");
    const companies = await import("@/modules/companies/service");
    const notifications = await import("@/modules/notifications/service");
    const audit = await import("@/lib/audit");
    const rateLimit = await import("@/lib/rate-limit");
    expect(candidates.getOwnCandidate).toHaveBeenCalledWith("c1");
    expect(contacts.findContactEmail).toHaveBeenCalledWith("c1");
    expect(contacts.getOwnContacts).toHaveBeenCalledWith("c1");
    expect(companies.findMemberRole).toHaveBeenCalledWith("co1", "u1");
    expect(companies.listMemberUserIds).toHaveBeenCalledWith("co1", ["owner"]);
    expect(notifications.safeNotify).toHaveBeenCalledWith(
      "application_received",
      ["u1"],
      { a: 1 },
    );
    expect(audit.recordAudit).toHaveBeenCalledWith(entry);
    expect(rateLimit.enforceRateLimit).toHaveBeenCalledWith("apply", "u1");
  }, 30_000);
});
