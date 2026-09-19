"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { requestPasswordReset, updatePassword } from "@/lib/services/auth";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"request" | "update">("request");
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Supabase redirects back here with a recovery session already active
  // when the user clicks the emailed link — detect that and switch modes.
  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("update");
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await requestPasswordReset(email, `${window.location.origin}/reset-password`);
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSent(true);
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await updatePassword(newPassword);
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  if (mode === "update") {
    return (
      <div className="min-h-screen flex flex-col justify-center px-6 max-w-sm mx-auto w-full">
        <h1 className="text-xl font-semibold mb-6">Set a new password</h1>
        <form onSubmit={handleUpdate} className="flex flex-col gap-4">
          <Input
            id="newPassword"
            type="password"
            label="New password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          {error && <p className="text-bad text-sm">{error}</p>}
          <Button type="submit" fullWidth loading={loading}>
            Update password
          </Button>
        </form>
      </div>
    );
  }

  if (sent) {
    return (
      <div className="min-h-screen flex flex-col justify-center px-6 max-w-sm mx-auto w-full text-center">
        <h1 className="text-xl font-semibold mb-2">Check your email</h1>
        <p className="text-muted">We sent a password reset link to {email}.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center px-6 max-w-sm mx-auto w-full">
      <h1 className="text-xl font-semibold mb-1">Reset password</h1>
      <p className="text-muted mb-6">We&apos;ll email you a reset link.</p>
      <form onSubmit={handleRequest} className="flex flex-col gap-4">
        <Input
          id="email"
          type="email"
          label="Email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {error && <p className="text-bad text-sm">{error}</p>}
        <Button type="submit" fullWidth loading={loading}>
          Send reset link
        </Button>
      </form>
    </div>
  );
}

