import { pgTable, text, timestamp, integer, pgEnum } from "drizzle-orm/pg-core";
import { createId } from "@paralleldrive/cuid2";
import { leaguesTable } from "./leagues";

export const fixtureStatusEnum = pgEnum("fixture_status", ["pending", "submitted", "disputed", "completed", "forfeited"]);

export const fixturesTable = pgTable("fixtures", {
  id: text("id").primaryKey().$defaultFn(() => createId()),
  leagueId: text("league_id").notNull().references(() => leaguesTable.id),
  homePlayerId: text("home_player_id").notNull(),
  homeTeamName: text("home_team_name").notNull(),
  awayPlayerId: text("away_player_id").notNull(),
  awayTeamName: text("away_team_name").notNull(),
  round: integer("round").notNull(),
  status: fixtureStatusEnum("status").notNull().default("pending"),
  homeScore: integer("home_score"),
  awayScore: integer("away_score"),
  homeScreenshot: text("home_screenshot"),
  awayScreenshot: text("away_screenshot"),
  scheduledAt: timestamp("scheduled_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
