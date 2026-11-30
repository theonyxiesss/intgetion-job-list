import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The merge rules are tested in @intgetion/users; these cases check platform files.
describe("shared profile (D503)", () => {
  it("exports and deletes the shared profile with the account (17-gdpr)", () => {
    const privacy = readFileSync(
      join(process.cwd(), "src/modules/privacy/repo/privacy-repo.ts"),
      "utf8",
    );
    expect(privacy).toContain("from public.user_profiles where user_id");
    expect(privacy).toContain("delete from public.user_profiles");
  });

  it("migration 0064 fills from the candidate, then the employer, then the creator name", () => {
    const sql = readFileSync(
      join(process.cwd(), "src/db/migrations/0064_user_profiles.sql"),
      "utf8",
    );
    expect(sql).toContain("enable_rls_deny_all('public.user_profiles')");
    expect(sql).toMatch(
      /NULLIF\(btrim\(cp\.full_name\), ''\),\s*NULLIF\(btrim\(ep\.full_name\), ''\),\s*NULLIF\(btrim\(cr\.display_name\), ''\)/,
    );
    expect(sql).toContain("u.status <> 'deleted'");
    expect(sql).toContain("ON CONFLICT (user_id) DO NOTHING");
  });
});
