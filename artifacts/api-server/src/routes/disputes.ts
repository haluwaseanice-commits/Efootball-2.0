import { Router } from "express";
import { db } from "@workspace/db";
import { disputesTable, fixturesTable, standingsTable, playersTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { logger } from "../lib/logger";
import { ResolveDisputeParams, ResolveDisputeBody } from "@workspace/api-zod";

export const disputesRouter = Router();

// GET /disputes
disputesRouter.get("/", async (req, res) => {
  try {
    const disputes = await db.select().from(disputesTable).orderBy(desc(disputesTable.createdAt));
    res.json(disputes.map(formatDispute));
  } catch (err) {
    logger.error({ err }, "Failed to get disputes");
    res.status(500).json({ error: "Failed to get disputes" });
  }
});

// POST /disputes/:id/resolve
disputesRouter.post("/:id/resolve", async (req, res) => {
  const paramsParsed = ResolveDisputeParams.safeParse(req.params);
  if (!paramsParsed.success) return res.status(400).json({ error: "Invalid id" });

  const bodyParsed = ResolveDisputeBody.safeParse(req.body);
  if (!bodyParsed.success) return res.status(400).json({ error: bodyParsed.error.message });

  try {
    const [dispute] = await db.select().from(disputesTable).where(eq(disputesTable.id, paramsParsed.data.id));
    if (!dispute) return res.status(404).json({ error: "Dispute not found" });

    const [fixture] = await db.select().from(fixturesTable).where(eq(fixturesTable.id, dispute.fixtureId));
    if (!fixture) return res.status(404).json({ error: "Fixture not found" });

    const { resolution, notes } = bodyParsed.data;

    let homeScore: number;
    let awayScore: number;

    switch (resolution) {
      case "home_win":
        homeScore = 3;
        awayScore = 0;
        break;
      case "away_win":
        homeScore = 0;
        awayScore = 3;
        break;
      case "draw":
        homeScore = 1;
        awayScore = 1;
        break;
      case "replay":
        // Reset fixture to pending, close dispute
        await db.update(fixturesTable).set({
          status: "pending",
          homeScore: null,
          awayScore: null,
          homeScreenshot: null,
          awayScreenshot: null,
        }).where(eq(fixturesTable.id, fixture.id));

        const [resolvedDispute] = await db.update(disputesTable).set({
          status: "resolved",
          resolution: notes ?? "Replay ordered",
          resolvedAt: new Date(),
        }).where(eq(disputesTable.id, paramsParsed.data.id)).returning();

        return res.json(formatDispute(resolvedDispute));
      default:
        return res.status(400).json({ error: "Invalid resolution" });
    }

    // Apply result to standings
    await updateStanding(fixture.leagueId, fixture.homePlayerId, homeScore, awayScore);
    await updateStanding(fixture.leagueId, fixture.awayPlayerId, awayScore, homeScore);

    // Update fixture
    await db.update(fixturesTable).set({
      status: "completed",
      homeScore,
      awayScore,
      completedAt: new Date(),
    }).where(eq(fixturesTable.id, fixture.id));

    const [resolved] = await db.update(disputesTable).set({
      status: "resolved",
      resolution: `${resolution}${notes ? `: ${notes}` : ""}`,
      resolvedAt: new Date(),
    }).where(eq(disputesTable.id, paramsParsed.data.id)).returning();

    res.json(formatDispute(resolved));
  } catch (err) {
    logger.error({ err }, "Failed to resolve dispute");
    res.status(500).json({ error: "Failed to resolve dispute" });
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

function formatDispute(d: typeof disputesTable.$inferSelect) {
  return {
    id: d.id,
    fixtureId: d.fixtureId,
    homePlayerId: d.homePlayerId,
    awayPlayerId: d.awayPlayerId,
    homeReport: d.homeReport ?? null,
    awayReport: d.awayReport ?? null,
    status: d.status,
    resolution: d.resolution ?? null,
    createdAt: d.createdAt.toISOString(),
    resolvedAt: d.resolvedAt?.toISOString() ?? null,
  };
}
