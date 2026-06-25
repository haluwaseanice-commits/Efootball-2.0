import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useGetPayments, useCreatePayment, useGetLeagues, useGetPrizePool, getGetPaymentsQueryKey, getGetPrizePoolQueryKey } from "@workspace/api-client-react";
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
    verified: "bg-green-500/10 text-green-400 border-green-500/20",
    rejected: "bg-red-500/10 text-red-400 border-red-500/20",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${map[status] ?? "bg-muted text-muted-foreground border-border"}`}>
      {status}
    </span>
  );
}

export default function PaymentsPage() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const { data: leagues } = useGetLeagues();
  const activeLeague = leagues?.find(l => l.status === "active") ?? leagues?.[0];
  const { data: payments, isLoading } = useGetPayments();
  const lid = activeLeague?.id ?? "";
  const { data: prizePool } = useGetPrizePool(lid, { query: { queryKey: getGetPrizePoolQueryKey(lid), enabled: !!activeLeague?.id } });
  const createPayment = useCreatePayment();

  const myPayments = payments?.filter(p => p.playerId === currentUser?.uid) ?? [];
  const hasVerifiedPayment = myPayments.some(p => p.status === "verified");

  const [form, setForm] = useState({ mpesaRef: "", screenshotFile: null as File | null });
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");
  const [showForm, setShowForm] = useState(false);

  const upload = (file: File): Promise<string> =>
    new Promise((res, rej) => {
      const task = uploadBytesResumable(ref(storage, `payments/${currentUser!.uid}_${Date.now()}`), file);
      task.on("state_changed", () => {}, rej, async () => res(await getDownloadURL(task.snapshot.ref)));
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLeague) { setMsg("No active league found"); return; }
    setUploading(true); setMsg("");
    try {
      let screenshotUrl = "";
      if (form.screenshotFile) screenshotUrl = await upload(form.screenshotFile);
      await createPayment.mutateAsync({
        data: {
          playerId: currentUser!.uid,
          leagueId: activeLeague.id,
          amount: activeLeague.entryFee,
          mpesaRef: form.mpesaRef,
          screenshotUrl,
        },
      });
      queryClient.invalidateQueries({ queryKey: getGetPaymentsQueryKey() });
      setMsg("Payment submitted! An admin will verify it shortly.");
      setShowForm(false);
      setForm({ mpesaRef: "", screenshotFile: null });
    } catch (err: any) {
      setMsg(err.message || "Failed to submit payment");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold text-foreground">Payments</h1>

      {/* Payment status */}
      <Card className={`border ${hasVerifiedPayment ? "border-green-500/30 bg-green-500/5" : "border-yellow-500/30 bg-yellow-500/5"}`}>
        <CardContent className="pt-4 flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${hasVerifiedPayment ? "bg-green-500/20" : "bg-yellow-500/20"}`}>
            {hasVerifiedPayment ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5 text-green-400"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5 text-yellow-400"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            )}
          </div>
          <div>
            <p className={`font-semibold text-sm ${hasVerifiedPayment ? "text-green-400" : "text-yellow-400"}`}>
              {hasVerifiedPayment ? "Payment Verified" : "Payment Required"}
            </p>
            <p className="text-xs text-muted-foreground">
              {hasVerifiedPayment ? "You are eligible to participate" : `Entry fee: KES ${activeLeague?.entryFee ?? 100}`}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Prize pool */}
      {prizePool && (
        <Card className="border-border">
          <CardHeader className="pb-2"><CardTitle className="text-base">Prize Pool</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground text-sm">Total Collected</span>
              <span className="font-bold text-foreground">KES {prizePool.totalCollected.toLocaleString()}</span>
            </div>
            <div className="space-y-2">
              {[
                { label: "1st Place", pct: "50%", val: prizePool.firstPlace, color: "text-yellow-400" },
                { label: "2nd Place", pct: "30%", val: prizePool.secondPlace, color: "text-gray-400" },
                { label: "3rd Place", pct: "20%", val: prizePool.thirdPlace, color: "text-orange-400" },
              ].map(p => (
                <div key={p.label} className="flex items-center gap-2">
                  <span className={`text-sm font-medium w-24 ${p.color}`}>{p.label}</span>
                  <div className="flex-1 bg-muted rounded-full h-2">
                    <div className="bg-primary h-2 rounded-full" style={{ width: p.pct }} />
                  </div>
                  <span className="text-sm font-medium text-foreground w-24 text-right">KES {p.val.toLocaleString()}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground pt-1">
              {prizePool.verifiedPayments} verified · {prizePool.pendingPayments} pending
            </p>
          </CardContent>
        </Card>
      )}

      {/* Submit payment */}
      {!hasVerifiedPayment && (
        !showForm ? (
          <Button onClick={() => setShowForm(true)} className="w-full">Submit M-Pesa Payment</Button>
        ) : (
          <Card className="border-border">
            <CardHeader className="pb-2"><CardTitle className="text-base">Submit Payment</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="p-3 bg-muted/30 rounded text-sm text-muted-foreground">
                  Send <strong className="text-foreground">KES {activeLeague?.entryFee ?? 100}</strong> via M-Pesa, then submit your reference and screenshot here.
                </div>
                {msg && <div className="p-3 bg-primary/10 border border-primary/20 rounded text-primary text-sm">{msg}</div>}
                <div className="space-y-1">
                  <Label>M-Pesa Reference</Label>
                  <Input value={form.mpesaRef} onChange={e => setForm(f => ({...f, mpesaRef: e.target.value}))} placeholder="e.g. QGH3K2LFKP" required />
                </div>
                <div className="space-y-1">
                  <Label>Payment Screenshot</Label>
                  <Input type="file" accept="image/*" onChange={e => setForm(f => ({...f, screenshotFile: e.target.files?.[0] ?? null}))} />
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" className="flex-1" onClick={() => setShowForm(false)}>Cancel</Button>
                  <Button type="submit" className="flex-1" disabled={uploading || createPayment.isPending}>
                    {uploading ? "Uploading..." : "Submit Payment"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )
      )}

      {/* My payment history */}
      {myPayments.length > 0 && (
        <Card className="border-border">
          <CardHeader className="pb-2"><CardTitle className="text-base">My Payments</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {myPayments.map(p => (
              <div key={p.id} className="flex items-center justify-between p-2 border border-border rounded-lg">
                <div>
                  <p className="text-sm font-medium text-foreground">KES {Number(p.amount).toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">{p.mpesaRef ?? "No ref"} · {new Date(p.createdAt).toLocaleDateString()}</p>
                </div>
                <StatusBadge status={p.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
