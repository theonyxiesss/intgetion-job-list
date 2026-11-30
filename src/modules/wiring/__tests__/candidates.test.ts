import { describe, expect, it, vi } from "vitest";

vi.mock("@/modules/taxonomy/service", () => ({
  normalizeSkill: vi.fn(async () => ({ kind: "matched", skillId: "s1" })),
}));
vi.mock("@/modules/contacts/service", () => ({
  findContactEmail: vi.fn(async () => "a@example.com"),
}));
vi.mock("@/modules/users/service", () => ({
  writeSharedFacts: vi.fn(async () => undefined),
}));
vi.mock("@/modules/applications/service", () => ({
  employerCanSeeCandidate: vi.fn(async () => true),
}));

describe("candidates ports wiring", () => {
  it("is registered by importing the candidates shim", async () => {
    await import("@/modules/candidates/service");
    const { candidatesPorts } = await import("@intgetion/candidates/ports");
    const ports = candidatesPorts();

    await expect(ports.normalizeSkill("TS", "user")).resolves.toEqual({
      kind: "matched",
      skillId: "s1",
    });
    await expect(ports.findContactEmail("c1")).resolves.toBe("a@example.com");
    await expect(ports.employerCanSeeCandidate("v1", "c1")).resolves.toBe(true);

    const tx = { marker: "tx" };
    await expect(
      ports.writeSharedFacts("u1", { displayName: "Anna" }, "fill", tx),
    ).resolves.toBeUndefined();

    const taxonomy = await import("@/modules/taxonomy/service");
    const contacts = await import("@/modules/contacts/service");
    const users = await import("@/modules/users/service");
    const applications = await import("@/modules/applications/service");
    expect(taxonomy.normalizeSkill).toHaveBeenCalledWith("TS", "user");
    expect(contacts.findContactEmail).toHaveBeenCalledWith("c1");
    expect(applications.employerCanSeeCandidate).toHaveBeenCalledWith(
      "v1",
      "c1",
    );
    expect(users.writeSharedFacts).toHaveBeenCalledWith(
      "u1",
      { displayName: "Anna" },
      "fill",
      tx,
    );
  });

  it("can be wired again without error", async () => {
    const { wireCandidates } = await import("@/modules/wiring/candidates");
    expect(() => wireCandidates()).not.toThrow();
  });
});
