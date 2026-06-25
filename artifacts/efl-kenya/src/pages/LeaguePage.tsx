import { useGetLeagues, useGetLeagueStandings, getGetLeagueStandingsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LeaguePage() {
  const { data: leagues, isLoading: leaguesLoading } = useGetLeagues();
  const activeLeague = leagues?.find(l => l.status === "active") ?? leagues?.[0];

  const lid = activeLeague?.id ?? "";
  const { data: standings, isLoading: standingsLoading } = useGetLeagueStandings(lid, {
    query: { queryKey: getGetLeagueStandingsQueryKey(lid), enabled: !!activeLeague?.id },
  });

  const isLoading = leaguesLoading || standingsLoading;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">League Standings</h1>
        {activeLeague && <p className="text-muted-foreground text-sm mt-1">{activeLeague.name} — Season {activeLeague.season}</p>}
      </div>

      <Card className="border-border">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-12 text-center">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : !standings || standings.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <p className="font-medium">No standings yet</p>
              <p className="text-sm mt-1">Season fixtures haven't been generated</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-muted-foreground text-xs border-b border-border bg-muted/20">
                    <th className="text-left py-3 pl-4 w-8">#</th>
                    <th className="text-left py-3 pl-2">Team</th>
                    <th className="text-center py-3 px-2">P</th>
                    <th className="text-center py-3 px-2">W</th>
                    <th className="text-center py-3 px-2">D</th>
                    <th className="text-center py-3 px-2">L</th>
                    <th className="text-center py-3 px-2">GF</th>
                    <th className="text-center py-3 px-2">GA</th>
                    <th className="text-center py-3 px-2">GD</th>
                    <th className="text-center py-3 pr-4 font-bold text-foreground">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((s, idx) => (
                    <tr
                      key={s.playerId}
                      className={`border-b border-border/50 hover:bg-muted/30 transition-colors ${idx === 0 ? "bg-primary/5" : ""}`}
                    >
                      <td className="py-3 pl-4">
                        <span className={`font-bold text-xs ${idx === 0 ? "text-yellow-400" : idx === 1 ? "text-gray-400" : idx === 2 ? "text-orange-400" : "text-muted-foreground"}`}>
                          {s.position}
                        </span>
                      </td>
                      <td className="py-3 pl-2">
                        <div className="flex items-center gap-2">
                          {s.teamLogo ? (
                            <img src={s.teamLogo} alt="" className="w-6 h-6 rounded object-cover" />
                          ) : (
                            <div className="w-6 h-6 rounded bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary">
                              {s.teamName.charAt(0)}
                            </div>
                          )}
                          <span className="font-medium text-foreground">{s.teamName}</span>
                        </div>
                      </td>
                      <td className="text-center py-3 px-2 text-muted-foreground">{s.played}</td>
                      <td className="text-center py-3 px-2 text-green-400 font-medium">{s.won}</td>
                      <td className="text-center py-3 px-2 text-muted-foreground">{s.drawn}</td>
                      <td className="text-center py-3 px-2 text-red-400 font-medium">{s.lost}</td>
                      <td className="text-center py-3 px-2 text-muted-foreground">{s.goalsFor}</td>
                      <td className="text-center py-3 px-2 text-muted-foreground">{s.goalsAgainst}</td>
                      <td className="text-center py-3 px-2 text-muted-foreground">
                        {s.goalDifference > 0 ? `+${s.goalDifference}` : s.goalDifference}
                      </td>
                      <td className="text-center py-3 pr-4 font-bold text-primary text-base">{s.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-yellow-400 inline-block" /> 1st — 50% prize</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-gray-400 inline-block" /> 2nd — 30% prize</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-orange-400 inline-block" /> 3rd — 20% prize</span>
      </div>
    </div>
  );
}
