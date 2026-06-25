import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { Redirect } from "wouter";
import {
  useGetPlayers, useGetDisputes, useGetPayments, useGetLeagues, useGetLeagueFixtures,
  useUpdatePlayerStatus, useResolveDispute, useVerifyPayment, useCreateLeague, useGenerateFixtures,
  useAssignForfeit,
  getGetPlayersQueryKey, getGetDisputesQueryKey, getGetPaymentsQueryKey, getGetLeaguesQueryKey, getGetLeagueFixturesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function StatusBadge({ status, variant = "default" }: { status: string; variant?: string }) {
  const map: Record<string, string> = {
    pending: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    verified: "bg-green-500/10 text-green-400 border-green-500/20",
    rejected: "bg-red-500/10 text-red-400 border-red-500/20",
    open: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    resolved: "bg-green-500/10 text-green-400 border-green-500/20",
    active: "bg-green-500/10 text-green-400 border-green-500/20",
    suspended: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    banned: "bg-red-500/10 text-red-400 border-red-500/20",
    registration: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    completed: "bg-gray-500/10 text-gray-400 border-gray-500/20",
    forfeited: "bg-red-500/10 text-red-400 border-red-500/20",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${map[status] ?? "bg-muted text-muted-foreground border-border"}`}>
      {status}
    </span>
  );
}

const TABS = ["Overview", "Players", "Fixtures", "Disputes", "Payments", "Seasons"] as const;
type Tab = typeof TABS[number];

export default function AdminPage() {
  const { currentUser } = useAuth();
  const [tab, setTab] = useState<Tab>("Overview");
  const queryClient = useQueryClient();

  const { data: players } = useGetPlayers();
  const { data: disputes } = useGetDisputes();
  const { data: payments } = useGetPayments();
  const { data: leagues } = useGetLeagues();
  const activeLeague = leagues?.find(l => l.status === "active") ?? leagues?.[0];
  const alid = activeLeague?.id ?? "";
  const { data: fixtures } = useGetLeagueFixtures(alid, { query: { queryKey: getGetLeagueFixturesQueryKey(alid), enabled: !!activeLeague?.id } });

  const updatePlayerStatus = useUpdatePlayerStatus();
  const resolveDispute = useResolveDispute();
  const verifyPayment = useVerifyPayment();
  const createLeague = useCreateLeague();
  const generateFixtures = useGenerateFixtures();
  const assignForfeit = useAssignForfeit();

  const [newLeague, setNewLeague] = useState({ name: "", season: "", entryFee: "100" });
  const [leagueMsg, setLeagueMsg] = useState("");
  const [actionMsg, setActionMsg] = useState("");

  // Guard: check admin role
  const playerData = players?.find(p => p.id === currentUser?.uid);
  if (playerData && playerData.role !== "admin") return <Redirect to="/" />;

  const pendingPayments = payments?.filter(p => p.status === "pending") ?? [];
  const openDisputes = disputes?.filter(d => d.status === "open") ?? [];

  const handlePlayerStatus = async (id: string, status: "active" | "suspended" | "banned") => {
    try {
      await updatePlayerStatus.mutateAsync({ id, data: { status } });
      queryClient.invalidateQueries({ queryKey: getGetPlayersQueryKey() });
    } catch (err: any) { setActionMsg(err.message); }
  };

  const handleResolve = async (id: string, resolution: "home_win" | "away_win" | "draw" | "replay") => {
    try {
      await resolveDispute.mutateAsync({ id, data: { resolution } });
      queryClient.invalidateQueries({ queryKey: getGetDisputesQueryKey() });
    } catch (err: any) { setActionMsg(err.message); }
  };

  const handleVerify = async (id: string) => {
    try {
      await verifyPayment.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getGetPaymentsQueryKey() });
    } catch (err: any) { setActionMsg(err.message); }
  };

  const handleCreateLeague = async (e: React.FormEvent) => {
    e.preventDefault(); setLeagueMsg("");
    try {
      await createLeague.mutateAsync({ data: { name: newLeague.name, season: newLeague.season, entryFee: Number(newLeague.entryFee) } });
      queryClient.invalidateQueries({ queryKey: getGetLeaguesQueryKey() });
      setLeagueMsg("League created!");
      setNewLeague({ name: "", season: "", entryFee: "100" });
    } catch (err: any) { setLeagueMsg(err.message); }
  };

  const handleGenerateFixtures = async () => {
    if (!activeLeague) return;
    try {
      await generateFixtures.mutateAsync({ id: activeLeague.id });
      queryClient.invalidateQueries();
      setActionMsg("Fixtures generated!");
    } catch (err: any) { setActionMsg(err.message); }
  };

  const handleForfeit = async (id: string) => {
    try {
      await assignForfeit.mutateAsync({ id });
      queryClient.invalidateQueries();
    } catch (err: any) { setActionMsg(err.message); }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Admin Dashboard</h1>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted/30 p-1 rounded-lg overflow-x-auto">
        {TABS.map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 min-w-fit px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {actionMsg && <div className="p-3 bg-primary/10 border border-primary/20 rounded text-sm text-primary">{actionMsg}</div>}

      {/* Overview */}
      {tab === "Overview" && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {[
            { label: "Total Players", value: players?.length ?? 0 },
            { label: "Active League", value: activeLeague?.name ?? "None" },
            { label: "Open Disputes", value: openDisputes.length },
            { label: "Pending Payments", value: pendingPayments.length },
            { label: "Total Fixtures", value: fixtures?.length ?? 0 },
            { label: "Completed", value: fixtures?.filter(f => f.status === "completed").length ?? 0 },
          ].map(s => (
            <Card key={s.label} className="border-border">
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-xl font-bold text-foreground mt-1">{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Players */}
      {tab === "Players" && (
        <Card className="border-border">
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {(players ?? []).map(p => (
                <div key={p.id} className="flex items-center justify-between p-3 gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{p.displayName}</p>
                    <p className="text-xs text-muted-foreground">{p.teamName} · {p.email}</p>
                    <div className="flex gap-1 mt-1">
                      <StatusBadge status={p.status} />
                      {p.paymentVerified && <span className="text-xs bg-green-500/10 text-green-400 border border-green-500/20 px-1.5 py-0.5 rounded">Paid</span>}
                    </div>
                  </div>
                  <div className="flex gap-1 flex-wrap justify-end">
                    {p.status !== "active" && (
                      <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => handlePlayerStatus(p.id, "active")}>Activate</Button>
                    )}
                    {p.status !== "suspended" && (
                      <Button size="sm" variant="outline" className="text-xs h-7 text-orange-400 border-orange-400/30" onClick={() => handlePlayerStatus(p.id, "suspended")}>Suspend</Button>
                    )}
                    {p.status !== "banned" && (
                      <Button size="sm" variant="outline" className="text-xs h-7 text-destructive border-destructive/30" onClick={() => handlePlayerStatus(p.id, "banned")}>Ban</Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Fixtures */}
      {tab === "Fixtures" && (
        <div className="space-y-4">
          <Button onClick={handleGenerateFixtures} disabled={generateFixtures.isPending || !activeLeague} className="w-full">
            {generateFixtures.isPending ? "Generating..." : "Generate Fixtures for Active League"}
          </Button>
          <Card className="border-border">
            <CardContent className="p-0">
              <div className="divide-y divide-border max-h-96 overflow-y-auto">
                {(fixtures ?? []).map(f => (
                  <div key={f.id} className="flex items-center justify-between p-3">
                    <div>
                      <p className="text-sm text-foreground">{f.homeTeamName} vs {f.awayTeamName}</p>
                      <p className="text-xs text-muted-foreground">Round {f.round}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={f.status} />
                      {f.status === "pending" && (
                        <Button size="sm" variant="outline" className="text-xs h-7 text-destructive border-destructive/30" onClick={() => handleForfeit(f.id)}>Forfeit</Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Disputes */}
      {tab === "Disputes" && (
        <div className="space-y-3">
          {(disputes ?? []).length === 0 ? (
            <Card className="border-border"><CardContent className="py-8 text-center text-muted-foreground">No disputes</CardContent></Card>
          ) : (disputes ?? []).map(d => (
            <Card key={d.id} className="border-border">
              <CardContent className="pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-foreground">Fixture Dispute</p>
                  <StatusBadge status={d.status} />
                </div>
                {d.homeReport && <p className="text-xs text-muted-foreground">Home: {d.homeReport}</p>}
                {d.awayReport && <p className="text-xs text-muted-foreground">Away: {d.awayReport}</p>}
                {d.status === "open" && (
                  <div className="flex gap-2 flex-wrap">
                    <Button size="sm" className="text-xs h-7" onClick={() => handleResolve(d.id, "home_win")}>Home Win</Button>
                    <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => handleResolve(d.id, "away_win")}>Away Win</Button>
                    <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => handleResolve(d.id, "draw")}>Draw</Button>
                    <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => handleResolve(d.id, "replay")}>Replay</Button>
                  </div>
                )}
                {d.resolution && <p className="text-xs text-green-400">Resolution: {d.resolution}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Payments */}
      {tab === "Payments" && (
        <Card className="border-border">
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {(payments ?? []).length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">No payments</div>
              ) : (payments ?? []).map(p => (
                <div key={p.id} className="flex items-center justify-between p-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">KES {Number(p.amount).toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">{p.mpesaRef ?? "No ref"} · {new Date(p.createdAt).toLocaleDateString()}</p>
                    {p.screenshotUrl && (
                      <a href={p.screenshotUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline">View screenshot</a>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={p.status} />
                    {p.status === "pending" && (
                      <Button size="sm" className="text-xs h-7" onClick={() => handleVerify(p.id)}>Verify</Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Seasons */}
      {tab === "Seasons" && (
        <div className="space-y-4">
          <Card className="border-border">
            <CardHeader className="pb-2"><CardTitle className="text-base">Create New Season</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleCreateLeague} className="space-y-3">
                {leagueMsg && <div className="p-3 bg-primary/10 border border-primary/20 rounded text-primary text-sm">{leagueMsg}</div>}
                <div className="space-y-1">
                  <Label>League Name</Label>
                  <Input value={newLeague.name} onChange={e => setNewLeague(f => ({...f, name: e.target.value}))} placeholder="EFL Kenya Season 2" required />
                </div>
                <div className="space-y-1">
                  <Label>Season</Label>
                  <Input value={newLeague.season} onChange={e => setNewLeague(f => ({...f, season: e.target.value}))} placeholder="2025" required />
                </div>
                <div className="space-y-1">
                  <Label>Entry Fee (KES)</Label>
                  <Input type="number" value={newLeague.entryFee} onChange={e => setNewLeague(f => ({...f, entryFee: e.target.value}))} required />
                </div>
                <Button type="submit" className="w-full" disabled={createLeague.isPending}>
                  {createLeague.isPending ? "Creating..." : "Create League"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardHeader className="pb-2"><CardTitle className="text-base">All Leagues</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {(leagues ?? []).map(l => (
                <div key={l.id} className="flex items-center justify-between p-2 border border-border rounded">
                  <div>
                    <p className="text-sm font-medium text-foreground">{l.name}</p>
                    <p className="text-xs text-muted-foreground">Season {l.season} · {l.totalTeams} teams · KES {l.entryFee}</p>
                  </div>
                  <StatusBadge status={l.status} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
