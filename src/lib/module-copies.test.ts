import { describe, expect, it } from "vitest";
import { findDuplicateModules } from "../../scripts/module-copies.mjs";

const SHA_OLD = "a".repeat(40);
const SHA_NEW = "ddefe10356d249aae10df092f9c0da8ab47891a2";
const url = (name: string, sha: string) =>
  `https://codeload.github.com/theonyxiesss/intgetion-${name}/tar.gz/${sha}`;

const lock = (body: string) =>
  `lockfileVersion: '9.0'\n\noverrides:\n  '@intgetion/kit': github:theonyxiesss/intgetion-kit#v0.4.0\n\npackages:\n${body}\nsnapshots:\n`;

const pkg = (name: string, sha: string) =>
  `  '@intgetion/${name}@${url(name, sha)}':\n    resolution: {gitHosted: true, tarball: ${url(name, sha)}}\n    version: 0.4.0\n\n`;

describe("findDuplicateModules", () => {
  it("reports a module resolved from two sources", () => {
    const text = lock(pkg("kit", SHA_OLD) + pkg("kit", SHA_NEW));
    expect(findDuplicateModules(text)).toEqual([
      {
        name: "@intgetion/kit",
        versions: [url("kit", SHA_OLD), url("kit", SHA_NEW)],
      },
    ]);
  });

  it("returns nothing for a single copy, ignoring peer suffixes and overrides", () => {
    const peers = "(drizzle-orm@0.45.3(postgres@3.4.9))(postgres@3.4.9)";
    const text =
      lock(pkg("kit", SHA_NEW)) +
      `  '@intgetion/kit@${url("kit", SHA_NEW)}${peers}':\n    dependencies:\n      postgres: 3.4.9\n`;
    expect(findDuplicateModules(text)).toEqual([]);
  });

  it("counts nested dependency references", () => {
    const text =
      lock(pkg("kit", SHA_NEW)) +
      `  '@intgetion/jobs@${url("jobs", SHA_NEW)}':\n    dependencies:\n      '@intgetion/kit': ${url("kit", SHA_OLD)}\n`;
    expect(findDuplicateModules(text).map((d) => d.name)).toEqual([
      "@intgetion/kit",
    ]);
  });

  it("ignores packages outside @intgetion", () => {
    const text = lock(
      "  'left-pad@1.0.0':\n    resolution: {}\n\n  'left-pad@2.0.0':\n    resolution: {}\n\n",
    );
    expect(findDuplicateModules(text)).toEqual([]);
  });
});
