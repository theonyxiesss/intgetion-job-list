import { getSqlClient, maxConnections } from "@intgetion/kit";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

// Kept for existing importers; the implementation lives in the kit.
export { maxConnections };

const create = () => drizzle(getSqlClient(), { schema });

let database: ReturnType<typeof create> | undefined;

/** One drizzle instance per process, on the kit's shared postgres.js client. */
export function getDb() {
  database ??= create();
  return database;
}
