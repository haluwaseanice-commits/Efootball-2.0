import { Router } from "express";
import { db } from "@workspace/db";
import { standingsTable } from "@workspace/db";
import { desc } from "drizzle-orm";
import { logger } from "../lib/logger";

export const leaderboardRouter = Router();

// GET /leaderboard
leaderboardRouter.get("/", async (req, res) => {
  try {
    const standings = await db.select().from(standingsTable);

    const topScorers = [...standings]
      .sort((a, b) => b.goalsFor - a.goalsFor)
      .slice(0, 10)
      .map((s, i) => ({
        playerId: s.playerId,
        teamName: s.teamName,
        teamLogo: s.teamLogo ?? null,
        value: s.goalsFor,
        rank: i + 1,
      }));

    const mostWins = [...standings]
      .sort((a, b) => b.won - a.won)
      .slice(0, 10)
      .map((s, i) => ({
        playerId: s.playerId,
        teamName: s.teamName,
        teamLogo: s.teamLogo ?? null,
        value: s.won,
        rank: i + 1,
      }));

    const bestDefense = [...standings]
      .sort((a, b) => a.goalsAgainst - b.goalsAgainst)
      .slice(0, 10)
      .map((s, i) => ({
        playerId: s.playerId,
        teamName: s.teamName,
        teamLogo: s.teamLogo ?? null,
        value: s.goalsAgainst,
        rank: i + 1,
      }));

    // Win streak not stored separately, use points as a proxy
    const highestWinStreak = [...standings]
      .sort((a, b) => b.points - a.points)
      .slice(0, 10)
      .map((s, i) => ({
        playerId: s.playerId,
        teamName: s.teamName,
        teamLogo: s.teamLogo ?? null,
        value: s.points,
        rank: i + 1,
      }));

    res.json({ topScorers, mostWins, bestDefense, highestWinStreak });
  } catch (err) {
    logger.error({ err }, "Failed to get leaderboard");
    res.status(500).json({ error: "Failed to get leaderboard" });
  }
});
