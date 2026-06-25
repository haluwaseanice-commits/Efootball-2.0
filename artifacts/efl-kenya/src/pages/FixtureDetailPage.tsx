import { useState } from "react";
import { useParams } from "wouter";
import { useGetFixture, useSubmitResult, getGetFixtureQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth-context";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { storage } from "@/lib/firebase";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    submitted: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    completed: "bg-green-500/10 text-green-400 border-green-500/20",
    disputed: "bg-red-500/10 text-red-400 border-red-500/20",
    forfeited: "bg-gray-500/10 text-gray-400 border-gray-500/20",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded text-xs font-medium border ${map[status] ?? "bg-muted text-muted-foreground border-border"}`}>
      {status.toUpperCase()}
    </span>
  );
}

export default function FixtureDetailPage() {
  const params = useParams() as { id: string };
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();

  const { data: fixture, isLoading } = useGetFixture(params.id);
  const submitResult = useSubmitResult();

  const [form, setForm] = useState({ goalsScored: "", goalsConceded: "", screenshot: null as File | null });
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isParticipant = currentUser && fixture &&
    (fixture.homePlayerId === currentUser.uid || fixture.awayPlayerId === currentUser.uid);

  const canSubmit = isParticipant && fixture &&
    (fixture.status === "pending" || fixture.status === "submitted");

  const uploadScreenshot = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const storageRef = ref(storage, `screenshots/${params.id}/${currentUser!.uid}_${Date.now()}`);
      const task = uploadBytesResumable(storageRef, file);
      task.on("state_changed",
        snap => setUploadProgress(Math.round(snap.bytesTransferred / snap.totalBytes * 100)),
        reject,
        async () => resolve(await getDownloadURL(task.snapshot.ref))
      );
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setSuccess("");
    if (!form.screenshot) { setError("Screenshot is required"); return; }
    setUploading(true);
    try {
      const screenshotUrl = await uploadScreenshot(form.screenshot);
      await submitResult.mutateAsync({
        id: params.id,
        data: {
          goalsScored: parseInt(form.goalsScored),
          goalsConceded: parseInt(form.goalsConceded),
          screenshotUrl,
          submittingPlayerId: currentUser!.uid,
        },
      });
      queryClient.invalidateQueries({ queryKey: getGetFixtureQueryKey(params.id) });
      setSuccess("Result submitted successfully!");
      setForm({ goalsScored: "", goalsConceded: "", screenshot: null });
    } catch (err: any) {
      setError(err.message || "Failed to submit result");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  if (isLoading) return (
    <div className="py-12 text-center">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
    </div>
  );

  if (!fixture) return <div className="text-muted-foreground text-center py-12">Fixture not found</div>;

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-foreground">Fixture Detail</h1>
        <p className="text-muted-foreground text-sm mt-1">Round {fixture.round}</p>
      </div>

      {/* Match card */}
      <Card className="border-border">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-4">
            <div className="text-center flex-1">
              <p className="font-bold text-lg text-foreground">{fixture.homeTeamName}</p>
              <p className="text-xs text-muted-foreground">Home</p>
            </div>
            <div className="text-center px-4">
              {fixture.homeScore !== null && fixture.awayScore !== null ? (
                <p className="text-3xl font-black text-foreground tabular-nums">{fixture.homeScore} – {fixture.awayScore}</p>
              ) : (
                <p className="text-xl font-bold text-muted-foreground">vs</p>
              )}
              <div className="mt-2"><StatusBadge status={fixture.status} /></div>
            </div>
            <div className="text-center flex-1">
              <p className="font-bold text-lg text-foreground">{fixture.awayTeamName}</p>
              <p className="text-xs text-muted-foreground">Away</p>
            </div>
          </div>

          {fixture.completedAt && (
            <p className="text-xs text-muted-foreground text-center">
              Completed: {new Date(fixture.completedAt).toLocaleDateString()}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Screenshots */}
      {(fixture.homeScreenshot || fixture.awayScreenshot) && (
        <Card className="border-border">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Screenshots</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            {fixture.homeScreenshot && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">{fixture.homeTeamName}</p>
                <a href={fixture.homeScreenshot} target="_blank" rel="noopener noreferrer">
                  <img src={fixture.homeScreenshot} alt="Home screenshot" className="rounded border border-border w-full object-cover" />
                </a>
              </div>
            )}
            {fixture.awayScreenshot && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">{fixture.awayTeamName}</p>
                <a href={fixture.awayScreenshot} target="_blank" rel="noopener noreferrer">
                  <img src={fixture.awayScreenshot} alt="Away screenshot" className="rounded border border-border w-full object-cover" />
                </a>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Dispute info */}
      {fixture.status === "disputed" && (
        <Card className="border-red-500/20 bg-red-500/5">
          <CardContent className="pt-4">
            <p className="text-red-400 font-medium text-sm">This match is under dispute</p>
            <p className="text-muted-foreground text-xs mt-1">An admin will review the submitted scores and screenshots.</p>
          </CardContent>
        </Card>
      )}

      {/* Submit result form */}
      {canSubmit && (
        <Card className="border-border">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Submit Your Result</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <div className="p-3 bg-destructive/10 border border-destructive/30 rounded text-destructive text-sm">{error}</div>}
              {success && <div className="p-3 bg-green-500/10 border border-green-500/30 rounded text-green-400 text-sm">{success}</div>}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="scored">Goals Scored</Label>
                  <Input id="scored" type="number" min="0" value={form.goalsScored} onChange={e => setForm(f => ({...f, goalsScored: e.target.value}))} required />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="conceded">Goals Conceded</Label>
                  <Input id="conceded" type="number" min="0" value={form.goalsConceded} onChange={e => setForm(f => ({...f, goalsConceded: e.target.value}))} required />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="screenshot">Screenshot Proof</Label>
                <Input id="screenshot" type="file" accept="image/*" onChange={e => setForm(f => ({...f, screenshot: e.target.files?.[0] ?? null}))} required />
              </div>
              {uploading && (
                <div className="w-full bg-muted rounded-full h-1.5">
                  <div className="bg-primary h-1.5 rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />
                </div>
              )}
              <Button type="submit" className="w-full" disabled={uploading || submitResult.isPending}>
                {uploading ? `Uploading ${uploadProgress}%...` : submitResult.isPending ? "Submitting..." : "Submit Result"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
