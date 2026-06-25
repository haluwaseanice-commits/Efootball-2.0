import { pgTable, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createId } from "@paralleldrive/cuid2";
import { fixturesTable } from "./fixtures";

export const disputeStatusEnum = pgEnum("dispute_status", ["open", "resolved"]);

export const disputesTable = pgTable("disputes", {
  id: text("id").primaryKey().$defaultFn(() => createId()),
  fixtureId: text("fixture_id").notNull().references(() => fixturesTable.id),
  homePlayerId: text("home_player_id").notNull(),
  awayPlayerId: text("away_player_id").notNull(),
  homeReport: text("home_report"),
  awayReport: text("away_report"),
  status: disputeStatusEnum("status").notNull().default("open"),
  resolution: text("resolution"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});
