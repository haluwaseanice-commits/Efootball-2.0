import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useGetPlayer, useGetPlayerStats, useUpdatePlayer, getGetPlayerQueryKey, getGetPlayerStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { storage } from "@/lib/firebase";

export default function ProfilePage() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();

  const uid = currentUser?.uid ?? "";
  const { data: player, isLoading } = useGetPlayer(uid, {
    query: { queryKey: getGetPlayerQueryKey(uid), enabled: !!currentUser?.uid },
  });
  const { data: stats } = useGetPlayerStats(uid, {
    query: { queryKey: getGetPlayerStatsQueryKey(uid), enabled: !!currentUser?.uid },
  });
  const updatePlayer = useUpdatePlayer();

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ displayName: "", teamName: "", logoFile: null as File | null, photoFile: null as File | null });
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");

  const startEdit = () => {
    setForm({ displayName: player?.displayName ?? "", teamName: player?.teamName ?? "", logoFile: null, photoFile: null });
    setEditing(true);
    setMsg("");
  };

  const upload = (file: File, path: string): Promise<string> =>
    new Promise((res, rej) => {
      const task = uploadBytesResumable(ref(storage, path), file);
      task.on("state_changed", () => {}, rej, async () => res(await getDownloadURL(task.snapshot.ref)));
    });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setMsg("");
    try {
      let teamLogo = player?.teamLogo ?? null;
      let photoURL = player?.photoURL ?? null;
      if (form.logoFile) teamLogo = await upload(form.logoFile, `logos/${currentUser!.uid}_${Date.now()}`);
      if (form.photoFile) photoURL = await upload(form.photoFile, `photos/${currentUser!.uid}_${Date.now()}`);

      await updatePlayer.mutateAsync({
        id: currentUser!.uid,
        data: { displayName: form.displayName, teamName: form.teamName, teamLogo, photoURL },
      });
      queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey(currentUser!.uid) });
      setMsg("Profile updated!");
      setEditing(false);
    } catch (err: any) {
      setMsg(err.message || "Update failed");
    } finally {
      setUploading(false);
    }
  };

  if (isLoading) return (
    <div className="py-12 text-center">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
    </div>
  );

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold text-foreground">My Profile</h1>

      <Card className="border-border">
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            {player?.photoURL ? (
              <img src={player.photoURL} alt="" className="w-16 h-16 rounded-full object-cover border-2 border-border" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-2xl font-bold text-primary">
                {(player?.displayName ?? currentUser?.email ?? "?").charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <p className="text-lg font-bold text-foreground">{player?.displayName ?? currentUser?.displayName ?? "Player"}</p>
              <p className="text-sm text-muted-foreground">{player?.teamName ?? "No team set"}</p>
              <div className="flex items-center gap-2 mt-1">
                {player?.role === "admin" && (
                  <span className="text-xs bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded font-medium">Admin</span>
                )}
                <span className={`text-xs px-2 py-0.5 rounded font-medium border ${player?.paymentVerified ? "bg-green-500/10 text-green-400 border-green-500/20" : "bg-yellow-500/10 text-yellow-400 border-yellow-500/20"}`}>
                  {player?.paymentVerified ? "Payment Verified" : "Payment Pending"}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Matches", value: stats.totalMatches },
            { label: "Wins", value: stats.wins },
            { label: "Draws", value: stats.draws },
            { label: "Losses", value: stats.losses },
            { label: "Goals Scored", value: stats.goalsScored },
            { label: "Goals Conceded", value: stats.goalsConceded },
            { label: "Goal Diff", value: stats.goalDifference > 0 ? `+${stats.goalDifference}` : stats.goalDifference },
            { label: "Win Streak", value: stats.winStreak },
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
      )}

      {/* Edit form */}
      {!editing ? (
        <Button onClick={startEdit} variant="outline" className="w-full">Edit Profile</Button>
      ) : (
        <Card className="border-border">
          <CardHeader className="pb-2"><CardTitle className="text-base">Edit Profile</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              {msg && <div className="p-3 bg-primary/10 border border-primary/20 rounded text-primary text-sm">{msg}</div>}
              <div className="space-y-1">
                <Label>Display Name</Label>
                <Input value={form.displayName} onChange={e => setForm(f => ({...f, displayName: e.target.value}))} />
              </div>
              <div className="space-y-1">
                <Label>Team Name</Label>
                <Input value={form.teamName} onChange={e => setForm(f => ({...f, teamName: e.target.value}))} />
              </div>
              <div className="space-y-1">
                <Label>Team Logo</Label>
                <Input type="file" accept="image/*" onChange={e => setForm(f => ({...f, logoFile: e.target.files?.[0] ?? null}))} />
              </div>
              <div className="space-y-1">
                <Label>Profile Picture</Label>
                <Input type="file" accept="image/*" onChange={e => setForm(f => ({...f, photoFile: e.target.files?.[0] ?? null}))} />
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setEditing(false)}>Cancel</Button>
                <Button type="submit" className="flex-1" disabled={uploading || updatePlayer.isPending}>
                  {uploading ? "Uploading..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
