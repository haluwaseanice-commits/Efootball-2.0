import { Router } from "express";
import { db } from "@workspace/db";
import { fixturesTable, disputesTable, standingsTable, playersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "../lib/logger";
import {
  GetFixtureParams,
  SubmitResultParams,
  SubmitResultBody,
} from "@workspace/api-zod";

export const fixturesRouter = Router();

// GET /fixtures/:id
fixturesRouter.get("/:id", async (req, res) => {
  const parsed = GetFixtureParams.safeParse(req.params);
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const [fixture] = await db.select().from(fixturesTable).where(eq(fixturesTable.id, parsed.data.id));
    if (!fixture) return res.status(404).json({ error: "Fixture not found" });
    res.json(formatFixture(fixture));
  } catch (err) {
    logger.error({ err }, "Failed to get fixture");
    res.status(500).json({ error: "Failed to get fixture" });
  }
});

// POST /fixtures/:id/result
fixturesRouter.post("/:id/result", async (req, res) => {
  const paramsParsed = SubmitResultParams.safeParse(req.params);
  if (!paramsParsed.success) return res.status(400).json({ error: "Invalid id" });

  const bodyParsed = SubmitResultBody.safeParse(req.body);
  if (!bodyParsed.success) return res.status(400).json({ error: bodyParsed.error.message });

  try {
    const [fixture] = await db.select().from(fixturesTable).where(eq(fixturesTable.id, paramsParsed.data.id));
    if (!fixture) return res.status(404).json({ error: "Fixture not found" });

    const { goalsScored, goalsConceded, screenshotUrl, submittingPlayerId } = bodyParsed.data;
    const isHome = submittingPlayerId === fixture.homePlayerId;

    // Build update object
    const updates: Partial<typeof fixturesTable.$inferInsert> = {};

    if (isHome) {
      updates.homeScore = goalsScored;
      updates.homeScreenshot = screenshotUrl;
      // Away score from home's perspective = goalsConceded
      if (fixture.awayScore !== null) {
        // Both submitted — check match
        if (goalsScored === fixture.awayScore && goalsConceded === fixture.homeScore) {
          // Consistent
          updates.status = "completed";
          updates.completedAt = new Date();
          await applyResult(fixture.id, fixture.leagueId, fixture.homePlayerId, fixture.awayPlayerId, goalsScored, goalsConceded);
        } else {
          // Mismatch → dispute
          updates.status = "disputed";
          await createDispute(fixture, `Home: ${goalsScored}-${goalsConceded}`, `Away: ${fixture.awayScore}-${fixture.homeScore}`);
        }
      } else {
        updates.status = "submitted";
      }
    } else {
      updates.awayScore = goalsScored;
      updates.awayScreenshot = screenshotUrl;
      if (fixture.homeScore !== null) {
        // Check match
        if (goalsScored === fixture.homeScore && goalsConceded === fixture.awayScore) {
          updates.status = "completed";
          updates.completedAt = new Date();
          await applyResult(fixture.id, fixture.leagueId, fixture.homePlayerId, fixture.awayPlayerId, fixture.homeScore, goalsScored);
        } else {
          updates.status = "disputed";
          await createDispute(fixture, `Home: ${fixture.homeScore}-${fixture.awayScore}`, `Away: ${goalsScored}-${goalsConceded}`);
        }
      } else {
        updates.status = "submitted";
      }
    }

    const [updated] = await db.update(fixturesTable).set(updates).where(eq(fixturesTable.id, paramsParsed.data.id)).returning();
    res.json(formatFixture(updated));
  } catch (err) {
    logger.error({ err }, "Failed to submit result");
    res.status(500).json({ error: "Failed to submit result" });
  }
});

async function applyResult(
  fixtureId: string,
  leagueId: string,
  homePlayerId: string,
  awayPlayerId: string,
  homeScore: number,
  awayScore: number,
) {
  // Update standings for home player
  await updateStanding(leagueId, homePlayerId, homeScore, awayScore);
  // Update standings for away player
  await updateStanding(leagueId, awayPlayerId, awayScore, homeScore);
}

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
      leagueId,
      playerId,
      teamName,
      teamLogo,
      played: 1,
      won,
      drawn,
      lost,
      goalsFor: scored,
      goalsAgainst: conceded,
      points: pts,
    });
  }
}

async function createDispute(fixture: typeof fixturesTable.$inferSelect, homeReport: string, awayReport: string) {
  // Check if dispute already exists
  const [existing] = await db.select().from(disputesTable)
    .where(eq(disputesTable.fixtureId, fixture.id));
  if (!existing) {
    await db.insert(disputesTable).values({
      fixtureId: fixture.id,
      homePlayerId: fixture.homePlayerId,
      awayPlayerId: fixture.awayPlayerId,
      homeReport,
      awayReport,
      status: "open",
    });
  }
}

function formatFixture(f: typeof fixturesTable.$inferSelect) {
  return {
    id: f.id,
    leagueId: f.leagueId,
    homePlayerId: f.homePlayerId,
    homeTeamName: f.homeTeamName,
    awayPlayerId: f.awayPlayerId,
    awayTeamName: f.awayTeamName,
    round: f.round,
    status: f.status,
    homeScore: f.homeScore ?? null,
    awayScore: f.awayScore ?? null,
    homeScreenshot: f.homeScreenshot ?? null,
    awayScreenshot: f.awayScreenshot ?? null,
    scheduledAt: f.scheduledAt?.toISOString() ?? null,
    completedAt: f.completedAt?.toISOString() ?? null,
    createdAt: f.createdAt.toISOString(),
  };
}
