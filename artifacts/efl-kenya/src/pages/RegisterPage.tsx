import { useState } from "react";
import { Link } from "wouter";
import { createUserWithEmailAndPassword, sendEmailVerification, updateProfile } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function RegisterPage() {
  const [form, setForm] = useState({ email: "", password: "", displayName: "", teamName: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, form.email, form.password);
      await updateProfile(cred.user, { displayName: form.displayName });
      await sendEmailVerification(cred.user);
      setSuccess(true);
    } catch (err: any) {
      setError(err.code === "auth/email-already-in-use"
        ? "An account with this email already exists"
        : err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  if (success) return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-border">
        <CardContent className="pt-8 text-center space-y-4">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-8 h-8 text-primary"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
          <h2 className="text-xl font-bold text-foreground">Account Created</h2>
          <p className="text-muted-foreground text-sm">A verification link has been sent to <strong>{form.email}</strong>. Check your inbox and verify before logging in.</p>
          <Link href="/login"><Button className="w-full">Back to Sign In</Button></Link>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex w-14 h-14 bg-primary rounded-xl items-center justify-center mb-4">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8 text-primary-foreground">
              <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2"/>
              <path d="M12 6l1.5 4.5H18l-3.75 2.73 1.43 4.27L12 14.77 8.32 17.5l1.43-4.27L6 10.5h4.5z" fill="currentColor"/>
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-foreground">EFL Kenya</h1>
          <p className="text-muted-foreground text-sm mt-1">Join the league</p>
        </div>

        <Card className="border-border">
          <CardHeader>
            <CardTitle>Create Account</CardTitle>
            <CardDescription>Register to participate in the eFootball League Kenya</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-lg text-destructive text-sm">{error}</div>}
              <div className="space-y-2">
                <Label htmlFor="displayName">Display Name</Label>
                <Input id="displayName" value={form.displayName} onChange={e => setForm(f => ({...f, displayName: e.target.value}))} placeholder="Your gamer tag" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="teamName">Team Name</Label>
                <Input id="teamName" value={form.teamName} onChange={e => setForm(f => ({...f, teamName: e.target.value}))} placeholder="e.g. Nairobi FC" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} placeholder="you@example.com" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={form.password} onChange={e => setForm(f => ({...f, password: e.target.value}))} placeholder="Min. 6 characters" minLength={6} required />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Creating account..." : "Create Account"}
              </Button>
            </form>
            <p className="text-center text-sm text-muted-foreground mt-4">
              Already have an account?{" "}
              <Link href="/login"><a className="text-primary hover:underline font-medium">Sign in</a></Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
