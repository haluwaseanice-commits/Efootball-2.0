import { Router } from "express";
import { db } from "@workspace/db";
import { playersTable, fixturesTable, standingsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "../lib/logger";
import {
  UpdatePlayerStatusParams,
  UpdatePlayerStatusBody,
  AssignForfeitParams,
} from "@workspace/api-zod";

export const adminRouter = Router();

// PATCH /admin/players/:id/status
adminRouter.patch("/players/:id/status", async (req, res) => {
  const paramsParsed = UpdatePlayerStatusParams.safeParse(req.params);
  if (!paramsParsed.success) return res.status(400).json({ error: "Invalid id" });

  const bodyParsed = UpdatePlayerStatusBody.safeParse(req.body);
  if (!bodyParsed.success) return res.status(400).json({ error: bodyParsed.error.message });

  try {
    const [updated] = await db.update(playersTable).set({
      status: bodyParsed.data.status,
    }).where(eq(playersTable.id, paramsParsed.data.id)).returning();

    if (!updated) return res.status(404).json({ error: "Player not found" });

    res.json({
      id: updated.id,
      displayName: updated.displayName,
      teamName: updated.teamName,
      teamLogo: updated.teamLogo ?? null,
      photoURL: updated.photoURL ?? null,
      email: updated.email,
      status: updated.status,
      role: updated.role,
      paymentVerified: updated.paymentVerified,
      createdAt: updated.createdAt.toISOString(),
    });
  } catch (err) {
    logger.error({ err }, "Failed to update player status");
    res.status(500).json({ error: "Failed to update player status" });
  }
});

// POST /admin/fixtures/:id/forfeit
adminRouter.post("/fixtures/:id/forfeit", async (req, res) => {
  const parsed = AssignForfeitParams.safeParse(req.params);
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const [fixture] = await db.select().from(fixturesTable).where(eq(fixturesTable.id, parsed.data.id));
    if (!fixture) return res.status(404).json({ error: "Fixture not found" });

    // Assign 3-0 to home team (admin can decide who forfeited via notes)
    const homeScore = 3;
    const awayScore = 0;

    await updateStanding(fixture.leagueId, fixture.homePlayerId, homeScore, awayScore);
    await updateStanding(fixture.leagueId, fixture.awayPlayerId, awayScore, homeScore);

    const [updated] = await db.update(fixturesTable).set({
      status: "forfeited",
      homeScore,
      awayScore,
      completedAt: new Date(),
    }).where(eq(fixturesTable.id, parsed.data.id)).returning();

    res.json({
      id: updated.id,
      leagueId: updated.leagueId,
      homePlayerId: updated.homePlayerId,
      homeTeamName: updated.homeTeamName,
      awayPlayerId: updated.awayPlayerId,
      awayTeamName: updated.awayTeamName,
      round: updated.round,
      status: updated.status,
      homeScore: updated.homeScore ?? null,
      awayScore: updated.awayScore ?? null,
      homeScreenshot: updated.homeScreenshot ?? null,
      awayScreenshot: updated.awayScreenshot ?? null,
      scheduledAt: updated.scheduledAt?.toISOString() ?? null,
      completedAt: updated.completedAt?.toISOString() ?? null,
      createdAt: updated.createdAt.toISOString(),
    });
  } catch (err) {
    logger.error({ err }, "Failed to assign forfeit");
    res.status(500).json({ error: "Failed to assign forfeit" });
  }
});

async function updateStanding(leagueId: string, playerId: string, scored: number, conceded: number) {
  const [player] = await db.select().from(playersTable).where(eq(playersTable.id, playerId));
  const teamName = player?.teamName ?? "Unknown";
  const teamLogo = player?.teamLogo ?? null;

  const [existing] = await db.select().from(standingsTable)
    .where(and(eq(standingsTable.leagueId, leagueId), eq(standingsTable.playerId, playerId)));

  const won = scored > conceded ? 1 : 0;
  const drawn = scored === conceded ? 1 : 0;
  const lost = scored < conceded ? 1 : 0;
  const pts = won * 3 + drawn;

  if (existing) {
    await db.update(standingsTable).set({
      played: existing.played + 1,
      won: existing.won + won,
      drawn: existing.drawn + drawn,
      lost: existing.lost + lost,
      goalsFor: existing.goalsFor + scored,
      goalsAgainst: existing.goalsAgainst + conceded,
      points: existing.points + pts,
    }).where(and(eq(standingsTable.leagueId, leagueId), eq(standingsTable.playerId, playerId)));
  } else {
    await db.insert(standingsTable).values({
      leagueId, playerId, teamName, teamLogo,
      played: 1, won, drawn, lost,
      goalsFor: scored, goalsAgainst: conceded, points: pts,
    });
  }
}
