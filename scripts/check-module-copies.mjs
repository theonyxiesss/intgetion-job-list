import { readFileSync } from "node:fs";
import { findDuplicateModules } from "./module-copies.mjs";

const duplicates = findDuplicateModules(readFileSync("pnpm-lock.yaml", "utf8"));
if (duplicates.length > 0) {
  console.error("More than one copy of a module is installed:");
  for (const { name, versions } of duplicates) {
    console.error(`- ${name}`);
    for (const v of versions) console.error(`    ${v}`);
  }
  process.exit(1);
}
console.log("check:modules: one copy of each @intgetion module");
