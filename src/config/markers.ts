/**
 * Job markers (D202, MARKERS.md) are owned by @intgetion/taxonomy.
 * This file only re-exports the client-safe catalog entry, so the many
 * `@/config/markers` imports keep working. Never point it at the package root:
 * the root is server-only and client components import this file.
 */
export * from "@intgetion/taxonomy/catalog";
