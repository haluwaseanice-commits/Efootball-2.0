import { pgTable, text, timestamp, numeric, pgEnum } from "drizzle-orm/pg-core";
import { createId } from "@paralleldrive/cuid2";
import { leaguesTable } from "./leagues";

export const paymentStatusEnum = pgEnum("payment_status", ["pending", "verified", "rejected"]);

export const paymentsTable = pgTable("payments", {
  id: text("id").primaryKey().$defaultFn(() => createId()),
  playerId: text("player_id").notNull(),
  leagueId: text("league_id").notNull().references(() => leaguesTable.id),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  mpesaRef: text("mpesa_ref"),
  screenshotUrl: text("screenshot_url"),
  status: paymentStatusEnum("status").notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  verifiedAt: timestamp("verified_at"),
});
