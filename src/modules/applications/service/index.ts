/**
 * Applications now live in @intgetion/applications. This file re-exports its
 * server-only root, so `@/modules/applications/service` imports keep working,
 * and registers the platform ports on import (see
 * src/modules/wiring/applications.ts).
 */
import { wireApplications } from "@/modules/wiring/applications";

wireApplications();

export * from "@intgetion/applications";
