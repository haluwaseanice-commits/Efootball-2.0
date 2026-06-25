import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { updatePassword, EmailAuthProvider, reauthenticateWithCredential, deleteUser } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useTheme } from "next-themes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SettingsPage() {
  const { currentUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });
  const [pwMsg, setPwMsg] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteMsg, setDeleteMsg] = useState("");

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.next !== pwForm.confirm) { setPwMsg("Passwords don't match"); return; }
    setPwLoading(true); setPwMsg("");
    try {
      const cred = EmailAuthProvider.credential(currentUser!.email!, pwForm.current);
      await reauthenticateWithCredential(auth.currentUser!, cred);
      await updatePassword(auth.currentUser!, pwForm.next);
      setPwMsg("Password updated successfully");
      setPwForm({ current: "", next: "", confirm: "" });
    } catch (err: any) {
      setPwMsg(err.code === "auth/wrong-password" ? "Current password is incorrect" : err.message || "Failed to update password");
    } finally {
      setPwLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== currentUser?.email) { setDeleteMsg("Email doesn't match"); return; }
    try {
      await deleteUser(auth.currentUser!);
    } catch (err: any) {
      setDeleteMsg("Please sign in again before deleting your account");
    }
  };

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold text-foreground">Settings</h1>

      {/* Account info */}
      <Card className="border-border">
        <CardHeader className="pb-2"><CardTitle className="text-base">Account</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Email</span>
            <span className="text-sm text-foreground">{currentUser?.email}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Email Verified</span>
            <span className={`text-sm font-medium ${currentUser?.emailVerified ? "text-green-400" : "text-yellow-400"}`}>
              {currentUser?.emailVerified ? "Verified" : "Not verified"}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card className="border-border">
        <CardHeader className="pb-2"><CardTitle className="text-base">Appearance</CardTitle></CardHeader>
        <CardContent className="flex gap-2">
          <Button
            variant={theme === "dark" ? "default" : "outline"}
            size="sm"
            onClick={() => setTheme("dark")}
            className="flex-1"
          >
            Dark Mode
          </Button>
          <Button
            variant={theme === "light" ? "default" : "outline"}
            size="sm"
            onClick={() => setTheme("light")}
            className="flex-1"
          >
            Light Mode
          </Button>
        </CardContent>
      </Card>

      {/* Change password */}
      <Card className="border-border">
        <CardHeader className="pb-2"><CardTitle className="text-base">Change Password</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={changePassword} className="space-y-3">
            {pwMsg && (
              <div className={`p-3 rounded text-sm border ${pwMsg.includes("success") ? "bg-green-500/10 border-green-500/30 text-green-400" : "bg-destructive/10 border-destructive/30 text-destructive"}`}>
                {pwMsg}
              </div>
            )}
            <div className="space-y-1">
              <Label>Current Password</Label>
              <Input type="password" value={pwForm.current} onChange={e => setPwForm(f => ({...f, current: e.target.value}))} required />
            </div>
            <div className="space-y-1">
              <Label>New Password</Label>
              <Input type="password" value={pwForm.next} onChange={e => setPwForm(f => ({...f, next: e.target.value}))} minLength={6} required />
            </div>
            <div className="space-y-1">
              <Label>Confirm New Password</Label>
              <Input type="password" value={pwForm.confirm} onChange={e => setPwForm(f => ({...f, confirm: e.target.value}))} required />
            </div>
            <Button type="submit" className="w-full" disabled={pwLoading}>
              {pwLoading ? "Updating..." : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Legal links */}
      <Card className="border-border">
        <CardContent className="pt-4 flex gap-4">
          <a href="#" className="text-sm text-primary hover:underline">Privacy Policy</a>
          <a href="#" className="text-sm text-primary hover:underline">Terms of Service</a>
        </CardContent>
      </Card>

      {/* Danger zone */}
      <Card className="border-destructive/30 bg-destructive/5">
        <CardHeader className="pb-2"><CardTitle className="text-base text-destructive">Danger Zone</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">Type your email to confirm account deletion. This cannot be undone.</p>
          {deleteMsg && <div className="p-3 bg-destructive/10 border border-destructive/30 rounded text-destructive text-sm">{deleteMsg}</div>}
          <Input
            placeholder={currentUser?.email ?? ""}
            value={deleteConfirm}
            onChange={e => setDeleteConfirm(e.target.value)}
          />
          <Button
            variant="destructive"
            className="w-full"
            onClick={handleDeleteAccount}
            disabled={deleteConfirm !== currentUser?.email}
          >
            Delete Account
          </Button>
        </CardContent>
      </Card>

      <Button variant="outline" className="w-full text-destructive border-destructive/30 hover:bg-destructive/10" onClick={logout}>
        Sign Out
      </Button>
    </div>
  );
}
