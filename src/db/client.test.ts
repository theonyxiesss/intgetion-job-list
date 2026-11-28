import { getSqlClient } from "@intgetion/kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDb, maxConnections } from "./client";

describe("connections per instance (D247)", () => {
  it("opens a few through the transaction pooler, one elsewhere", () => {
    expect(
      maxConnections(
        "postgresql://u:p@aws-0.pooler.supabase.com:6543/postgres",
      ),
    ).toBe(4);
    expect(
      maxConnections(
        "postgresql://u:p@aws-0.pooler.supabase.com:5432/postgres",
      ),
    ).toBe(1);
    expect(maxConnections("postgresql://u:p@127.0.0.1:54322/postgres")).toBe(1);
    expect(maxConnections("not a url")).toBe(1);
  });
});

describe("platform database client", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is built on the shared kit pool", () => {
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@127.0.0.1:54322/postgres");
    expect(getDb().$client).toBe(getSqlClient());
  });

  it("returns one object per process", () => {
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@127.0.0.1:54322/postgres");
    expect(getDb()).toBe(getDb());
  });

  it("fails without DATABASE_URL", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.resetModules();
    const fresh = await import("./client");
    expect(() => fresh.getDb()).toThrow("DATABASE_URL is not set");
  });
});
