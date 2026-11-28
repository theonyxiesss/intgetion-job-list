// Finds @intgetion/* modules that pnpm-lock.yaml resolves from more than one source.
// Only the `packages:` and `snapshots:` sections are read: `overrides:` and
// `importers:` hold the tag spelling (github:...#vX.Y.Z), not the resolved copy.

const KEY_RE = /^ {2}'?(@intgetion\/[\w.-]+)@([^'\s(]+)/;
const DEP_RE = /^ {6}'?(@intgetion\/[\w.-]+)'?:\s+([^'\s(]+)/;

export function findDuplicateModules(lockText) {
  const found = new Map();
  let section = "";
  for (const line of lockText.split(/\r?\n/)) {
    if (/^\S/.test(line)) {
      section = line.replace(/:.*$/, "");
      continue;
    }
    if (section !== "packages" && section !== "snapshots") continue;
    const m = KEY_RE.exec(line) ?? DEP_RE.exec(line);
    if (!m) continue;
    if (!found.has(m[1])) found.set(m[1], new Set());
    found.get(m[1]).add(m[2]);
  }
  return [...found]
    .filter(([, sources]) => sources.size > 1)
    .map(([name, sources]) => ({ name, versions: [...sources] }));
}
