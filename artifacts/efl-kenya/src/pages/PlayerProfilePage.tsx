import { useParams } from "wouter";
import { useGetPlayer, useGetPlayerStats, getGetPlayerStatsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PlayerProfilePage() {
  const params = useParams() as { id: string };
  const { data: player, isLoading } = useGetPlayer(params.id);
  const { data: stats } = useGetPlayerStats(params.id, { query: { queryKey: getGetPlayerStatsQueryKey(params.id), enabled: !!params.id } });

  if (isLoading) return (
    <div className="py-12 text-center">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
    </div>
  );
  if (!player) return <div className="text-center text-muted-foreground py-12">Player not found</div>;

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold text-foreground">Player Profile</h1>

      <Card className="border-border">
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            {player.photoURL ? (
              <img src={player.photoURL} alt="" className="w-16 h-16 rounded-full object-cover border-2 border-border" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-2xl font-bold text-primary">
                {player.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <p className="text-lg font-bold text-foreground">{player.displayName}</p>
              <div className="flex items-center gap-2 mt-1">
                {player.teamLogo && <img src={player.teamLogo} alt="" className="w-5 h-5 rounded object-cover" />}
                <p className="text-sm text-muted-foreground">{player.teamName}</p>
              </div>
              <p className={`text-xs mt-1 ${player.status === "active" ? "text-green-400" : "text-red-400"}`}>
                {player.status}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {stats && (
        <>
          <h2 className="text-lg font-semibold text-foreground">Statistics</h2>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Matches", value: stats.totalMatches },
              { label: "Wins", value: stats.wins },
              { label: "Draws", value: stats.draws },
              { label: "Losses", value: stats.losses },
              { label: "Goals For", value: stats.goalsScored },
              { label: "Goals Against", value: stats.goalsConceded },
              { label: "Goal Diff", value: stats.goalDifference > 0 ? `+${stats.goalDifference}` : stats.goalDifference },
              { label: "Best Streak", value: stats.bestWinStreak },
              { label: "Clean Sheets", value: stats.cleanSheets },
            ].map(s => (
              <Card key={s.label} className="border-border">
                <CardContent className="pt-3 pb-3 text-center">
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <p className="text-xl font-bold text-foreground">{s.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
