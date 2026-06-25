import { useState } from "react";
import { useGetLeaderboard } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const tabs = [
  { key: "topScorers", label: "Top Scorers", unit: "goals" },
  { key: "mostWins", label: "Most Wins", unit: "wins" },
  { key: "bestDefense", label: "Best Defense", unit: "conceded" },
  { key: "highestWinStreak", label: "Win Streak", unit: "pts" },
] as const;

export default function LeaderboardPage() {
  const [activeTab, setActiveTab] = useState<typeof tabs[number]["key"]>("topScorers");
  const { data: leaderboard, isLoading } = useGetLeaderboard();

  const entries = leaderboard?.[activeTab] ?? [];
  const unit = tabs.find(t => t.key === activeTab)?.unit ?? "";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Leaderboard</h1>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted/30 p-1 rounded-lg overflow-x-auto">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 min-w-fit px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === tab.key
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Card className="border-border">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-12 text-center">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">No data yet</div>
          ) : (
            <div className="divide-y divide-border">
              {entries.map((entry, i) => (
                <Link key={entry.playerId} href={`/profile/${entry.playerId}`}>
                  <a className="flex items-center gap-3 p-4 hover:bg-muted/30 transition-colors">
                    <span className={`w-8 text-center font-black text-sm ${i === 0 ? "text-yellow-400" : i === 1 ? "text-gray-400" : i === 2 ? "text-orange-400" : "text-muted-foreground"}`}>
                      {entry.rank}
                    </span>
                    {entry.teamLogo ? (
                      <img src={entry.teamLogo} alt="" className="w-9 h-9 rounded-full object-cover border border-border" />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary text-sm">
                        {entry.teamName.charAt(0)}
                      </div>
                    )}
                    <span className="flex-1 font-medium text-foreground">{entry.teamName}</span>
                    <span className="font-bold text-primary">{entry.value} <span className="text-xs font-normal text-muted-foreground">{unit}</span></span>
                  </a>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
