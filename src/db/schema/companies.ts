/**
 * companies, company_members and employer_profiles now live in
 * @intgetion/companies (SQL foreign keys stay in the platform migrations).
 * moderation_queue stays here: the platform moderation owns it.
 */
import { sql } from "drizzle-orm";
import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { moderationStatus } from "./enums";
import { users } from "./users";

export {
  companies,
  companyMembers,
  employerProfiles,
} from "@intgetion/companies/db";

export const moderationQueue = pgTable(
  "moderation_queue",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    reason: text("reason").notNull(),
    riskFlags: jsonb("risk_flags")
      .notNull()
      .default(sql`'[]'::jsonb`),
    status: moderationStatus("status").notNull().default("pending"),
    assignedTo: uuid("assigned_to").references(() => users.id, {
      onDelete: "set null",
    }),
    decidedBy: uuid("decided_by").references(() => users.id, {
      onDelete: "set null",
    }),
    decisionNote: text("decision_note"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("moderation_queue_status_idx").on(table.status, table.createdAt),
  ],
);
