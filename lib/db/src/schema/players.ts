import { pgTable, text, timestamp, boolean, pgEnum } from "drizzle-orm/pg-core";

export const playerStatusEnum = pgEnum("player_status", ["active", "suspended", "banned"]);
export const playerRoleEnum = pgEnum("player_role", ["player", "admin"]);

export const playersTable = pgTable("players", {
  id: text("id").primaryKey(), // Firebase UID
  displayName: text("display_name").notNull(),
  teamName: text("team_name").notNull(),
  teamLogo: text("team_logo"),
  photoURL: text("photo_url"),
  email: text("email").notNull().unique(),
  status: playerStatusEnum("status").notNull().default("active"),
  role: playerRoleEnum("role").notNull().default("player"),
  paymentVerified: boolean("payment_verified").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
