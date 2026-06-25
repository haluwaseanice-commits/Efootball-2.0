import { pgTable, text, timestamp, integer, numeric, pgEnum } from "drizzle-orm/pg-core";
import { createId } from "@paralleldrive/cuid2";

export const leagueStatusEnum = pgEnum("league_status", ["registration", "active", "completed"]);

export const leaguesTable = pgTable("leagues", {
  id: text("id").primaryKey().$defaultFn(() => createId()),
  name: text("name").notNull(),
  season: text("season").notNull(),
  status: leagueStatusEnum("status").notNull().default("registration"),
  entryFee: numeric("entry_fee", { precision: 10, scale: 2 }).notNull().default("100"),
  startDate: text("start_date"),
  endDate: text("end_date"),
  totalTeams: integer("total_teams").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
