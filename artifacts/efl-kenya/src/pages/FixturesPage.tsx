import { useGetLeagues, useGetLeagueFixtures, getGetLeagueFixturesQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    submitted: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    completed: "bg-green-500/10 text-green-400 border-green-500/20",
    disputed: "bg-red-500/10 text-red-400 border-red-500/20",
    forfeited: "bg-gray-500/10 text-gray-400 border-gray-500/20",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${map[status] ?? "bg-muted text-muted-foreground border-border"}`}>
      {status}
    </span>
  );
}

export default function FixturesPage() {
  const { data: leagues } = useGetLeagues();
  const activeLeague = leagues?.find(l => l.status === "active") ?? leagues?.[0];

  const lid = activeLeague?.id ?? "";
  const { data: fixtures, isLoading } = useGetLeagueFixtures(lid, {
    query: { queryKey: getGetLeagueFixturesQueryKey(lid), enabled: !!activeLeague?.id },
  });

  const rounds = fixtures
    ? [...new Set(fixtures.map(f => f.round))].sort((a, b) => a - b)
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Fixtures</h1>
        {activeLeague && <p className="text-muted-foreground text-sm mt-1">{activeLeague.name}</p>}
      </div>

      {isLoading && (
        <div className="py-12 text-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      )}

      {!isLoading && (!fixtures || fixtures.length === 0) && (
        <Card className="border-border">
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground font-medium">No fixtures yet</p>
            <p className="text-sm text-muted-foreground mt-1">Fixtures will appear once the season starts</p>
          </CardContent>
        </Card>
      )}

      {rounds.map(round => {
        const roundFixtures = fixtures?.filter(f => f.round === round) ?? [];
        return (
          <Card key={round} className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Round {round}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {roundFixtures.map(f => (
                <Link key={f.id} href={`/fixtures/${f.id}`}>
                  <a className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/30 hover:border-primary/30 transition-all">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-foreground">{f.homeTeamName}</span>
                        <span className="text-muted-foreground text-xs">vs</span>
                        <span className="font-medium text-sm text-foreground">{f.awayTeamName}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 ml-4">
                      {f.homeScore !== null && f.awayScore !== null ? (
                        <span className="font-bold text-foreground text-sm tabular-nums">
                          {f.homeScore} – {f.awayScore}
                        </span>
                      ) : (
                        <span className="text-muted-foreground text-xs">vs</span>
                      )}
                      <StatusBadge status={f.status} />
                    </div>
                  </a>
                </Link>
              ))}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
