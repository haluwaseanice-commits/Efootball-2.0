import { pgTable, text, timestamp, integer, uniqueIndex } from "drizzle-orm/pg-core";
import { createId } from "@paralleldrive/cuid2";
import { leaguesTable } from "./leagues";

export const standingsTable = pgTable("standings", {
  id: text("id").primaryKey().$defaultFn(() => createId()),
  leagueId: text("league_id").notNull().references(() => leaguesTable.id),
  playerId: text("player_id").notNull(),
  teamName: text("team_name").notNull(),
  teamLogo: text("team_logo"),
  played: integer("played").notNull().default(0),
  won: integer("won").notNull().default(0),
  drawn: integer("drawn").notNull().default(0),
  lost: integer("lost").notNull().default(0),
  goalsFor: integer("goals_for").notNull().default(0),
  goalsAgainst: integer("goals_against").notNull().default(0),
  points: integer("points").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  uniqueStanding: uniqueIndex("unique_standing").on(table.leagueId, table.playerId),
}));
