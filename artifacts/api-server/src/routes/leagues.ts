import { Router } from "express";
import { db } from "@workspace/db";
import {
  leaguesTable,
  playersTable,
  fixturesTable,
  standingsTable,
  paymentsTable,
} from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { logger } from "../lib/logger";
import {
  CreateLeagueBody,
  GetLeagueParams,
  GetLeagueStandingsParams,
  GetLeagueFixturesParams,
  GenerateFixturesParams,
  GetLeagueSummaryParams,
  GetPrizePoolParams,
} from "@workspace/api-zod";

export const leaguesRouter = Router();

// GET /leagues
leaguesRouter.get("/", async (req, res) => {
  try {
    const leagues = await db.select().from(leaguesTable).orderBy(desc(leaguesTable.createdAt));
    res.json(leagues.map(formatLeague));
  } catch (err) {
    logger.error({ err }, "Failed to get leagues");
    res.status(500).json({ error: "Failed to get leagues" });
  }
});

// POST /leagues
leaguesRouter.post("/", async (req, res) => {
  const parsed = CreateLeagueBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

  try {
    const [league] = await db.insert(leaguesTable).values({
      name: parsed.data.name,
      season: parsed.data.season,
      status: "registration",
      entryFee: parsed.data.entryFee,
      startDate: parsed.data.startDate ?? null,
      endDate: null,
    }).returning();
    res.status(201).json(formatLeague(league));
  } catch (err) {
    logger.error({ err }, "Failed to create league");
    res.status(500).json({ error: "Failed to create league" });
  }
});

// GET /leagues/:id
leaguesRouter.get("/:id", async (req, res) => {
  const parsed = GetLeagueParams.safeParse(req.params);
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const [league] = await db.select().from(leaguesTable).where(eq(leaguesTable.id, parsed.data.id));
    if (!league) return res.status(404).json({ error: "League not found" });
    res.json(formatLeague(league));
  } catch (err) {
    logger.error({ err }, "Failed to get league");
    res.status(500).json({ error: "Failed to get league" });
  }
});

// GET /leagues/:id/standings
leaguesRouter.get("/:id/standings", async (req, res) => {
  const parsed = GetLeagueStandingsParams.safeParse(req.params);
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const standings = await db.select().from(standingsTable)
      .where(eq(standingsTable.leagueId, parsed.data.id))
      .orderBy(desc(standingsTable.points), desc(standingsTable.goalDifference));

    res.json(standings.map((s, i) => ({
      playerId: s.playerId,
      teamName: s.teamName,
      teamLogo: s.teamLogo,
      played: s.played,
      won: s.won,
      drawn: s.drawn,
      lost: s.lost,
      goalsFor: s.goalsFor,
      goalsAgainst: s.goalsAgainst,
      goalDifference: s.goalsFor - s.goalsAgainst,
      points: s.points,
      position: i + 1,
    })));
  } catch (err) {
    logger.error({ err }, "Failed to get standings");
    res.status(500).json({ error: "Failed to get standings" });
  }
});

// GET /leagues/:id/fixtures
leaguesRouter.get("/:id/fixtures", async (req, res) => {
  const parsed = GetLeagueFixturesParams.safeParse(req.params);
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const fixtures = await db.select().from(fixturesTable)
      .where(eq(fixturesTable.leagueId, parsed.data.id))
      .orderBy(fixturesTable.round, fixturesTable.createdAt);
    res.json(fixtures.map(formatFixture));
  } catch (err) {
    logger.error({ err }, "Failed to get fixtures");
    res.status(500).json({ error: "Failed to get fixtures" });
  }
});

// POST /leagues/:id/fixtures — generate round-robin fixtures
leaguesRouter.post("/:id/fixtures", async (req, res) => {
  const parsed = GenerateFixturesParams.safeParse(req.params);
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const [league] = await db.select().from(leaguesTable).where(eq(leaguesTable.id, parsed.data.id));
    if (!league) return res.status(404).json({ error: "League not found" });

    const players = await db.select().from(playersTable)
      .where(and(eq(playersTable.paymentVerified, true), eq(playersTable.status, "active")));

    if (players.length < 2) {
      return res.status(400).json({ error: "Need at least 2 verified players to generate fixtures" });
    }

    // Delete existing pending fixtures for this league
    await db.delete(fixturesTable)
      .where(and(eq(fixturesTable.leagueId, parsed.data.id), eq(fixturesTable.status, "pending")));

    // Round-robin algorithm (Berger tables)
    const generated = generateRoundRobin(players, parsed.data.id);

    if (generated.length === 0) {
      return res.json([]);
    }

    const inserted = await db.insert(fixturesTable).values(generated).returning();

    // Update league status to active
    await db.update(leaguesTable).set({ status: "active" }).where(eq(leaguesTable.id, parsed.data.id));

    // Initialize standings for all players
    await initializeStandings(players, parsed.data.id);

    res.status(201).json(inserted.map(formatFixture));
  } catch (err) {
    logger.error({ err }, "Failed to generate fixtures");
    res.status(500).json({ error: "Failed to generate fixtures" });
  }
});

// GET /leagues/:id/summary
leaguesRouter.get("/:id/summary", async (req, res) => {
  const parsed = GetLeagueSummaryParams.safeParse(req.params);
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const fixtures = await db.select().from(fixturesTable).where(eq(fixturesTable.leagueId, parsed.data.id));
    const completed = fixtures.filter(f => f.status === "completed" || f.status === "forfeited");
    const pending = fixtures.filter(f => f.status === "pending" || f.status === "submitted");
    const disputed = fixtures.filter(f => f.status === "disputed");

    const standings = await db.select().from(standingsTable)
      .where(eq(standingsTable.leagueId, parsed.data.id))
      .orderBy(desc(standingsTable.points), desc(standingsTable.goalDifference));

    const players = await db.select().from(playersTable).where(eq(playersTable.status, "active"));

    const topPlayer = players.reduce((best: typeof players[0] | null, p) => {
      return best === null ? p : p;
    }, null);

    const [league] = await db.select().from(leaguesTable).where(eq(leaguesTable.id, parsed.data.id));

    res.json({
      leagueId: parsed.data.id,
      totalTeams: league?.totalTeams ?? players.length,
      completedMatches: completed.length,
      pendingMatches: pending.length,
      disputedMatches: disputed.length,
      topScorer: topPlayer ? formatPlayer(topPlayer) : null,
      leader: standings[0] ? {
        playerId: standings[0].playerId,
        teamName: standings[0].teamName,
        teamLogo: standings[0].teamLogo,
        played: standings[0].played,
        won: standings[0].won,
        drawn: standings[0].drawn,
        lost: standings[0].lost,
        goalsFor: standings[0].goalsFor,
        goalsAgainst: standings[0].goalsAgainst,
        goalDifference: standings[0].goalsFor - standings[0].goalsAgainst,
        points: standings[0].points,
        position: 1,
      } : null,
    });
  } catch (err) {
    logger.error({ err }, "Failed to get league summary");
    res.status(500).json({ error: "Failed to get league summary" });
  }
});

// GET /leagues/:id/prize-pool
leaguesRouter.get("/:id/prize-pool", async (req, res) => {
  const parsed = GetPrizePoolParams.safeParse(req.params);
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const payments = await db.select().from(paymentsTable).where(eq(paymentsTable.leagueId, parsed.data.id));
    const verified = payments.filter(p => p.status === "verified");
    const pending = payments.filter(p => p.status === "pending");
    const totalCollected = verified.reduce((sum, p) => sum + Number(p.amount), 0);

    res.json({
      leagueId: parsed.data.id,
      totalCollected,
      currentPool: totalCollected,
      firstPlace: totalCollected * 0.5,
      secondPlace: totalCollected * 0.3,
      thirdPlace: totalCollected * 0.2,
      verifiedPayments: verified.length,
      pendingPayments: pending.length,
    });
  } catch (err) {
    logger.error({ err }, "Failed to get prize pool");
    res.status(500).json({ error: "Failed to get prize pool" });
  }
});

// --- helpers ---

function generateRoundRobin(players: { id: string; teamName: string }[], leagueId: string) {
  const n = players.length;
  const fixtures: { leagueId: string; homePlayerId: string; homeTeamName: string; awayPlayerId: string; awayTeamName: string; round: number; status: "pending" }[] = [];
  const list = [...players];
  const hasBye = n % 2 !== 0;
  if (hasBye) list.push({ id: "BYE", teamName: "BYE" });

  const total = list.length;
  const rounds = total - 1;
  const half = total / 2;

  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < half; i++) {
      const home = list[i];
      const away = list[total - 1 - i];
      if (home.id === "BYE" || away.id === "BYE") continue;
      fixtures.push({
        leagueId,
        homePlayerId: home.id,
        homeTeamName: home.teamName,
        awayPlayerId: away.id,
        awayTeamName: away.teamName,
        round: r + 1,
        status: "pending",
      });
    }
    // Rotate all except first element
    const last = list.splice(total - 1, 1)[0];
    list.splice(1, 0, last);
  }

  return fixtures;
}

async function initializeStandings(players: { id: string; teamName: string; teamLogo: string | null }[], leagueId: string) {
  for (const p of players) {
    const [existing] = await db.select().from(standingsTable)
      .where(and(eq(standingsTable.leagueId, leagueId), eq(standingsTable.playerId, p.id)));

    if (!existing) {
      await db.insert(standingsTable).values({
        leagueId,
        playerId: p.id,
        teamName: p.teamName,
        teamLogo: p.teamLogo,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
      });
    }
  }
}

function formatLeague(l: typeof leaguesTable.$inferSelect) {
  return {
    id: l.id,
    name: l.name,
    season: l.season,
    status: l.status,
    entryFee: Number(l.entryFee),
    startDate: l.startDate ?? null,
    endDate: l.endDate ?? null,
    totalTeams: l.totalTeams,
    createdAt: l.createdAt.toISOString(),
  };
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
