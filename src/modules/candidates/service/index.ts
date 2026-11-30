/**
 * Candidates now lives in @intgetion/candidates. This file re-exports its
 * server-only root, so `@/modules/candidates/service` imports keep working,
 * and registers the platform ports on import (see
 * src/modules/wiring/candidates.ts).
 */
import { wireCandidates } from "@/modules/wiring/candidates";

wireCandidates();

export * from "@intgetion/candidates";
