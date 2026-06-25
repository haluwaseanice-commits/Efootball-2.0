import { Router } from "express";
import { db } from "@workspace/db";
import { playersTable, fixturesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { logger } from "../lib/logger";
import {
  GetPlayerParams,
  UpdatePlayerParams,
  UpdatePlayerBody,
  GetPlayerStatsParams,
} from "@workspace/api-zod";

export const playersRouter = Router();

// GET /players
playersRouter.get("/", async (req, res) => {
  try {
    const players = await db.select().from(playersTable).orderBy(desc(playersTable.createdAt));
    res.json(players.map(formatPlayer));
  } catch (err) {
    logger.error({ err }, "Failed to get players");
    res.status(500).json({ error: "Failed to get players" });
  }
});

// GET /players/:id
playersRouter.get("/:id", async (req, res) => {
  const parsed = GetPlayerParams.safeParse(req.params);
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const [player] = await db.select().from(playersTable).where(eq(playersTable.id, parsed.data.id));
    if (!player) return res.status(404).json({ error: "Player not found" });
    res.json(formatPlayer(player));
  } catch (err) {
    logger.error({ err }, "Failed to get player");
    res.status(500).json({ error: "Failed to get player" });
  }
});

// PATCH /players/:id
playersRouter.patch("/:id", async (req, res) => {
  const paramsParsed = UpdatePlayerParams.safeParse(req.params);
  if (!paramsParsed.success) return res.status(400).json({ error: "Invalid id" });

  const bodyParsed = UpdatePlayerBody.safeParse(req.body);
  if (!bodyParsed.success) return res.status(400).json({ error: bodyParsed.error.message });

  try {
    const [updated] = await db.update(playersTable)
      .set({
        ...(bodyParsed.data.displayName ? { displayName: bodyParsed.data.displayName } : {}),
        ...(bodyParsed.data.teamName ? { teamName: bodyParsed.data.teamName } : {}),
        ...(bodyParsed.data.teamLogo !== undefined ? { teamLogo: bodyParsed.data.teamLogo } : {}),
        ...(bodyParsed.data.photoURL !== undefined ? { photoURL: bodyParsed.data.photoURL } : {}),
      })
      .where(eq(playersTable.id, paramsParsed.data.id))
      .returning();

    if (!updated) return res.status(404).json({ error: "Player not found" });
    res.json(formatPlayer(updated));
  } catch (err) {
    logger.error({ err }, "Failed to update player");
    res.status(500).json({ error: "Failed to update player" });
  }
});

// GET /players/:id/stats
playersRouter.get("/:id/stats", async (req, res) => {
  const parsed = GetPlayerStatsParams.safeParse(req.params);
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const fixtures = await db.select().from(fixturesTable);
    const playerFixtures = fixtures.filter(
      f => (f.homePlayerId === parsed.data.id || f.awayPlayerId === parsed.data.id) &&
           (f.status === "completed" || f.status === "forfeited")
    );

    let wins = 0, draws = 0, losses = 0;
    let goalsScored = 0, goalsConceded = 0;
    let cleanSheets = 0;
    let currentStreak = 0, bestStreak = 0;

    for (const f of playerFixtures) {
      const isHome = f.homePlayerId === parsed.data.id;
      const scored = isHome ? (f.homeScore ?? 0) : (f.awayScore ?? 0);
      const conceded = isHome ? (f.awayScore ?? 0) : (f.homeScore ?? 0);

      goalsScored += scored;
      goalsConceded += conceded;
      if (conceded === 0) cleanSheets++;

      if (scored > conceded) {
        wins++;
        currentStreak++;
        if (currentStreak > bestStreak) bestStreak = currentStreak;
      } else if (scored === conceded) {
        draws++;
        currentStreak = 0;
      } else {
        losses++;
        currentStreak = 0;
      }
    }

    res.json({
      playerId: parsed.data.id,
      totalMatches: playerFixtures.length,
      wins,
      draws,
      losses,
      goalsScored,
      goalsConceded,
      goalDifference: goalsScored - goalsConceded,
      winStreak: currentStreak,
      bestWinStreak: bestStreak,
      cleanSheets,
    });
  } catch (err) {
    logger.error({ err }, "Failed to get player stats");
    res.status(500).json({ error: "Failed to get player stats" });
  }
});

function formatPlayer(p: typeof playersTable.$inferSelect) {
  return {
    id: p.id,
    displayName: p.displayName,
    teamName: p.teamName,
    teamLogo: p.teamLogo ?? null,
    photoURL: p.photoURL ?? null,
    email: p.email,
    status: p.status,
    role: p.role,
    paymentVerified: p.paymentVerified,
    createdAt: p.createdAt.toISOString(),
  };
}
