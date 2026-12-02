import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The candidate profile cases moved to @intgetion/candidates; this cross-platform
// check stays here because it reads files across the platform (D508, D509).
describe("the shared profile is the source of name and zone (D508, D509)", () => {
  it("reads the name and zone from the shared profile in every other place", () => {
    const read = (path: string) =>
      readFileSync(join(process.cwd(), path), "utf8");
    expect(
      read(
        "node_modules/@intgetion/applications/src/modules/applications/repo/applications.ts",
      ),
    ).toContain("const sharedName = userProfiles.displayName;");
    expect(
      read(
        // Candidates moved to @intgetion/candidates; check the installed module source.
        "node_modules/@intgetion/candidates/src/modules/candidates/repo/storefront.ts",
      ),
    ).toContain("timezone: userProfiles.timezone,");
    expect(read("src/modules/admin-console/people-repo.ts")).not.toContain(
      "p.full_name",
    );
    expect(
      read(
        // Companies moved to @intgetion/companies; check the installed module source.
        "node_modules/@intgetion/companies/src/modules/companies/repo/company-repo.ts",
      ),
    ).toContain("up.display_name as full_name");
    for (const path of [
      "src/modules/notifications/service/morning-briefs.ts",
      "src/modules/notifications/service/briefs-admin.ts",
    ]) {
      expect(read(path)).toContain("up.timezone");
      expect(read(path)).not.toContain("cp.timezone");
    }
  });
});
