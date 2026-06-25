import { useGetLeagues, useGetLeagueSummary, useGetLeagueStandings, useGetLeagueFixtures, useGetPrizePool, getGetLeagueSummaryQueryKey, getGetLeagueStandingsQueryKey, getGetLeagueFixturesQueryKey, getGetPrizePoolQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth-context";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <Card className="border-border">
      <CardContent className="pt-5">
        <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">{label}</p>
        <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    submitted: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    completed: "bg-green-500/10 text-green-400 border-green-500/20",
    disputed: "bg-red-500/10 text-red-400 border-red-500/20",
    forfeited: "bg-gray-500/10 text-gray-400 border-gray-500/20",
    active: "bg-green-500/10 text-green-400 border-green-500/20",
    registration: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${map[status] ?? "bg-muted text-muted-foreground border-border"}`}>
      {status}
    </span>
  );
}

export default function DashboardPage() {
  const { currentUser } = useAuth();
  const { data: leagues } = useGetLeagues();
  const activeLeague = leagues?.find(l => l.status === "active") ?? leagues?.[0];

  const lid = activeLeague?.id ?? "";
  const { data: summary } = useGetLeagueSummary(lid, {
    query: { queryKey: getGetLeagueSummaryQueryKey(lid), enabled: !!activeLeague?.id },
  });
  const { data: standings } = useGetLeagueStandings(lid, {
    query: { queryKey: getGetLeagueStandingsQueryKey(lid), enabled: !!activeLeague?.id },
  });
  const { data: fixtures } = useGetLeagueFixtures(lid, {
    query: { queryKey: getGetLeagueFixturesQueryKey(lid), enabled: !!activeLeague?.id },
  });
  const { data: prizePool } = useGetPrizePool(lid, {
    query: { queryKey: getGetPrizePoolQueryKey(lid), enabled: !!activeLeague?.id },
  });

  const topStandings = standings?.slice(0, 5) ?? [];
  const recentFixtures = fixtures?.filter(f => f.status !== "pending").slice(-5).reverse() ?? [];
  const myFixtures = fixtures?.filter(f =>
    (f.homePlayerId === currentUser?.uid || f.awayPlayerId === currentUser?.uid) &&
    f.status === "pending"
  ).slice(0, 3) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        {activeLeague && (
          <p className="text-muted-foreground text-sm mt-1">
            {activeLeague.name} — <StatusBadge status={activeLeague.status} />
          </p>
        )}
      </div>

      {!activeLeague && (
        <Card className="border-border">
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">No active league season. Check back soon.</p>
          </CardContent>
        </Card>
      )}

      {activeLeague && (
        <>
          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard label="Teams" value={summary?.totalTeams ?? activeLeague.totalTeams} />
            <StatCard label="Completed" value={summary?.completedMatches ?? 0} sub="matches" />
            <StatCard label="Pending" value={summary?.pendingMatches ?? 0} sub="matches" />
            <StatCard label="Disputes" value={summary?.disputedMatches ?? 0} sub="open" />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {/* Prize pool */}
            {prizePool && (
              <Card className="border-border">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Prize Pool</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground text-sm">Total Collected</span>
                    <span className="font-bold text-foreground">KES {prizePool.totalCollected.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-yellow-400">1st Place (50%)</span>
                    <span className="font-medium">KES {prizePool.firstPlace.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">2nd Place (30%)</span>
                    <span className="font-medium">KES {prizePool.secondPlace.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-orange-400">3rd Place (20%)</span>
                    <span className="font-medium">KES {prizePool.thirdPlace.toLocaleString()}</span>
                  </div>
                  <div className="pt-2 border-t border-border text-xs text-muted-foreground">
                    {prizePool.verifiedPayments} verified • {prizePool.pendingPayments} pending
                  </div>
                </CardContent>
              </Card>
            )}

            {/* My upcoming fixtures */}
            <Card className="border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">My Upcoming Fixtures</CardTitle>
              </CardHeader>
              <CardContent>
                {myFixtures.length === 0 ? (
                  <p className="text-muted-foreground text-sm py-4 text-center">No pending fixtures</p>
                ) : (
                  <div className="space-y-2">
                    {myFixtures.map(f => (
                      <Link key={f.id} href={`/fixtures/${f.id}`}>
                        <a className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors">
                          <div className="text-sm">
                            <span className="font-medium">{f.homeTeamName}</span>
                            <span className="text-muted-foreground mx-1">vs</span>
                            <span className="font-medium">{f.awayTeamName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">Rd {f.round}</span>
                            <StatusBadge status={f.status} />
                          </div>
                        </a>
                      </Link>
                    ))}
                  </div>
                )}
                <Link href="/fixtures">
                  <Button variant="outline" size="sm" className="w-full mt-3">View All Fixtures</Button>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Top 5 standings */}
          {topStandings.length > 0 && (
            <Card className="border-border">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Standings (Top 5)</CardTitle>
                  <Link href="/league"><a className="text-primary text-xs hover:underline">Full table</a></Link>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-muted-foreground text-xs border-b border-border">
                        <th className="text-left py-2 pr-3 w-6">#</th>
                        <th className="text-left py-2">Team</th>
                        <th className="text-center py-2 px-1">P</th>
                        <th className="text-center py-2 px-1">W</th>
                        <th className="text-center py-2 px-1">D</th>
                        <th className="text-center py-2 px-1">L</th>
                        <th className="text-center py-2 px-1">GD</th>
                        <th className="text-center py-2 px-1 font-bold text-foreground">Pts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topStandings.map(s => (
                        <tr key={s.playerId} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="py-2 pr-3 text-muted-foreground font-medium">{s.position}</td>
                          <td className="py-2 font-medium">{s.teamName}</td>
                          <td className="text-center py-2 px-1 text-muted-foreground">{s.played}</td>
                          <td className="text-center py-2 px-1 text-green-400">{s.won}</td>
                          <td className="text-center py-2 px-1 text-muted-foreground">{s.drawn}</td>
                          <td className="text-center py-2 px-1 text-red-400">{s.lost}</td>
                          <td className="text-center py-2 px-1 text-muted-foreground">{s.goalDifference > 0 ? `+${s.goalDifference}` : s.goalDifference}</td>
                          <td className="text-center py-2 px-1 font-bold text-primary">{s.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recent results */}
          {recentFixtures.length > 0 && (
            <Card className="border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Recent Results</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {recentFixtures.map(f => (
                  <Link key={f.id} href={`/fixtures/${f.id}`}>
                    <a className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors">
                      <span className="text-sm font-medium">{f.homeTeamName}</span>
                      <div className="text-center">
                        {f.homeScore !== null && f.awayScore !== null ? (
                          <span className="font-bold text-foreground">{f.homeScore} - {f.awayScore}</span>
                        ) : (
                          <StatusBadge status={f.status} />
                        )}
                      </div>
                      <span className="text-sm font-medium">{f.awayTeamName}</span>
                    </a>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
