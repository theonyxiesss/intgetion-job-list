import { beforeEach, describe, expect, it, vi } from "vitest";

const insertValues = vi.fn(async () => undefined);
const upload = vi.fn();
const download = vi.fn();

vi.mock("@/lib/audit", () => ({ recordAudit: vi.fn(async () => undefined) }));
vi.mock("@/modules/notifications/service", () => ({
  safeNotify: vi.fn(async () => undefined),
}));
vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: vi.fn(async () => undefined),
  hit: vi.fn(async () => 1),
  rateKey: (bucket: string, key: string) => `${bucket}:${key}`,
  rateRules: { verificationRequest: { limit: 5, windowSeconds: 86400 } },
  retryAfterSeconds: () => 60,
}));
vi.mock("@/db/client", () => ({
  getDb: () => ({ insert: () => ({ values: insertValues }) }),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    storage: { from: () => ({ upload, download }) },
  }),
}));

describe("companies ports wiring", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    insertValues.mockClear();
  });

  it("is registered by importing the companies shim", async () => {
    await import("@/modules/companies/service");
    const { companiesPorts } = await import("@intgetion/companies/ports");
    const ports = companiesPorts();

    await ports.recordAudit({
      actorId: "u1",
      action: "company.create",
      entityType: "company",
    });
    const audit = await import("@/lib/audit");
    expect(audit.recordAudit).toHaveBeenCalledOnce();

    await ports.notify("company.verification_decided", ["u1"], { a: 1 });
    const notifications = await import("@/modules/notifications/service");
    expect(notifications.safeNotify).toHaveBeenCalledWith(
      "company.verification_decided",
      ["u1"],
      { a: 1 },
    );
  });

  it("uses the platform rule without a policy and the policy otherwise", async () => {
    const { companiesPortsImpl } = await import("@/modules/wiring/companies");
    const limits = await import("@/lib/rate-limit");
    await companiesPortsImpl.rateLimit("verificationRequest", "c1");
    expect(limits.enforceRateLimit).toHaveBeenCalledWith(
      "verificationRequest",
      "c1",
    );
    await expect(companiesPortsImpl.rateLimit("nope", "c1")).rejects.toThrow(
      /Unknown rate limit bucket/,
    );

    const policy = { limit: 5, windowSeconds: 3600 };
    await companiesPortsImpl.rateLimit("engagementBrief", "1.2.3.4", policy);
    expect(limits.hit).toHaveBeenCalledWith("engagementBrief:1.2.3.4", policy);
    vi.mocked(limits.hit).mockResolvedValueOnce(6);
    await expect(
      companiesPortsImpl.rateLimit("engagementBrief", "1.2.3.4", policy),
    ).rejects.toMatchObject({ status: 429 });
  });

  it("enqueues moderation through the passed transaction", async () => {
    const { companiesPortsImpl } = await import("@/modules/wiring/companies");
    const txValues = vi.fn(async () => undefined);
    const tx = { insert: () => ({ values: txValues }) };
    const input = {
      entityType: "company" as const,
      entityId: "c1",
      reason: "possible_duplicate",
      riskFlags: ["x"],
    };
    await companiesPortsImpl.enqueueModeration(input, tx);
    expect(txValues).toHaveBeenCalledWith(input);
    expect(insertValues).not.toHaveBeenCalled();

    await companiesPortsImpl.enqueueModeration(input);
    expect(insertValues).toHaveBeenCalledWith(input);
  });

  it("keeps the logo storage errors", async () => {
    const { companiesPortsImpl } = await import("@/modules/wiring/companies");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    await expect(
      companiesPortsImpl.uploadLogo("a.webp", Buffer.from("x"), "image/webp"),
    ).rejects.toMatchObject({ status: 503, code: "STORAGE_UNAVAILABLE" });
    await expect(companiesPortsImpl.downloadLogo("a.webp")).resolves.toBeNull();

    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "k");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.test");
    upload.mockResolvedValueOnce({ data: null, error: new Error("boom") });
    await expect(
      companiesPortsImpl.uploadLogo("a.webp", Buffer.from("x"), "image/webp"),
    ).rejects.toMatchObject({ status: 502, code: "STORAGE_ERROR" });
    upload.mockResolvedValueOnce({ data: { path: "a.webp" }, error: null });
    await expect(
      companiesPortsImpl.uploadLogo("a.webp", Buffer.from("x"), "image/webp"),
    ).resolves.toBe("a.webp");
    download.mockResolvedValueOnce({
      data: new Blob([Buffer.from("png")]),
      error: null,
    });
    const bytes = await companiesPortsImpl.downloadLogo("a.webp");
    expect(bytes?.toString()).toBe("png");
  });

  it("can be wired again without error", async () => {
    const { wireCompanies } = await import("@/modules/wiring/companies");
    expect(() => wireCompanies()).not.toThrow();
  });
});
