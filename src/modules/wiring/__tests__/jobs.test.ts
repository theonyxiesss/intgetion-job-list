import { describe, expect, it, vi } from "vitest";

vi.mock("@/modules/auth/service", () => ({
  requireActiveUserById: vi.fn(async (id: string) =>
    id === "u1" ? { id: "u1", platformRole: "admin", email: "x" } : null,
  ),
}));
vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: vi.fn(async () => {}),
}));
vi.mock("@/modules/taxonomy/service", () => ({
  normalizeSkill: vi.fn(async () => ({ kind: "matched", skillId: "s1" })),
}));
vi.mock("@intgetion/taxonomy", () => ({
  extractSkillIds: vi.fn((text: string, aliases: Map<string, string>) =>
    text.includes("react") ? [aliases.get("react")] : [],
  ),
}));
vi.mock("@/modules/companies/service", () => ({
  findMemberRole: vi.fn(async () => "owner"),
  getCompaniesForUser: vi.fn(async () => [
    { id: "c1", origin: "native", role: "owner" },
  ]),
}));
vi.mock("@/modules/billing/service", () => ({
  promotedHireJobIds: vi.fn(async () => ["j9"]),
  companyHasActiveTeam: vi.fn(async () => true),
}));
vi.mock("@/modules/applications/service", () => ({
  listActiveCandidateIds: vi.fn(async () => ["k1"]),
}));
vi.mock("@/modules/matching/service", () => ({
  enqueueMatchJob: vi.fn(async () => {}),
}));
vi.mock("@/modules/notifications/service", () => ({
  safeNotify: vi.fn(async () => {}),
}));
vi.mock("@/modules/seo/indexnow", () => ({
  submitToIndexNow: vi.fn(async () => {}),
}));
const aliasRows = [{ alias: "react", skillId: "s-react" }];
const globalInsert = vi.fn();
vi.mock("@/db/client", () => {
  const chain = {
    select: () => chain,
    from: () => chain,
    innerJoin: () => chain,
    where: async () => aliasRows,
    insert: (...args: unknown[]) => {
      globalInsert(...args);
      return { values: async () => undefined };
    },
  };
  return { getDb: () => chain };
});

async function ports() {
  await import("@/modules/jobs/service");
  const { jobsPorts } = await import("@intgetion/jobs/ports");
  return jobsPorts();
}

describe("jobs ports wiring", () => {
  it("is registered by importing the jobs shim and delegates each port", async () => {
    const p = await ports();
    await expect(p.activeUser("u1")).resolves.toEqual({
      id: "u1",
      platformRole: "admin",
    });
    await expect(p.activeUser("nope")).resolves.toBeNull();
    await p.rateLimit("jobCreateVerified", "c1");
    await expect(p.normalizeSkill("TS", "user")).resolves.toEqual({
      kind: "matched",
      skillId: "s1",
    });
    await expect(p.extractSkillIds("react dev")).resolves.toEqual(["s-react"]);
    await expect(p.findMemberRole("c1", "u1")).resolves.toBe("owner");
    await expect(p.companiesForUser("u1")).resolves.toHaveLength(1);
    await expect(p.promotedHireJobIds()).resolves.toEqual(["j9"]);
    await expect(p.companyHasActiveTeam("c1")).resolves.toBe(true);
    await expect(p.activeCandidateIds("j1")).resolves.toEqual(["k1"]);
    await p.enqueueMatchJob("j1");
    await p.notify("job.closed", ["k1"], { jobId: "j1" });
    await p.submitToIndexNow(["/jobs/j1"]);

    const rl = await import("@/lib/rate-limit");
    const matching = await import("@/modules/matching/service");
    const notifications = await import("@/modules/notifications/service");
    const seo = await import("@/modules/seo/indexnow");
    expect(rl.enforceRateLimit).toHaveBeenCalledWith("jobCreateVerified", "c1");
    expect(matching.enqueueMatchJob).toHaveBeenCalledWith("j1");
    expect(notifications.safeNotify).toHaveBeenCalledWith(
      "job.closed",
      ["k1"],
      { jobId: "j1" },
    );
    expect(seo.submitToIndexNow).toHaveBeenCalledWith(["/jobs/j1"]);
  }, 30_000);

  it("writes the moderation row through the given transaction", async () => {
    const p = await ports();
    const values = vi.fn(async () => undefined);
    const tx = { insert: vi.fn(() => ({ values })) };
    const input = {
      entityType: "job" as const,
      entityId: "j1",
      reason: "unverified_company_job_edit",
      riskFlags: ["x"],
    };
    await p.enqueueModeration(input, tx);
    expect(tx.insert).toHaveBeenCalledTimes(1);
    expect(values).toHaveBeenCalledWith(input);
    expect(globalInsert).not.toHaveBeenCalled();

    await p.enqueueModeration(input);
    expect(globalInsert).toHaveBeenCalledTimes(1);
  });

  it("can be wired again without error", async () => {
    const { wireJobs } = await import("@/modules/wiring/jobs");
    expect(() => wireJobs()).not.toThrow();
  });
});
