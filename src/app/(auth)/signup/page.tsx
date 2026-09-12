"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { signUp } from "@/lib/services/auth";

export default function SignUpPage() {
  const router = useRouter();
  const [storeName, setStoreName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await signUp({ storeName, email, password });
    setLoading(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.needsEmailConfirmation) {
      setConfirmSent(true);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  if (confirmSent) {
    return (
      <div className="min-h-screen flex flex-col justify-center px-6 max-w-sm mx-auto w-full text-center">
        <h1 className="text-xl font-semibold mb-2">Check your email</h1>
        <p className="text-muted">
          We sent a confirmation link to <span className="text-ink">{email}</span>. Open it to
          activate your store.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center px-6 py-12 max-w-sm mx-auto w-full">
      <h1 className="text-2xl font-semibold mb-1">Set up your store</h1>
      <p className="text-muted mb-8">Create an owner account</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          id="storeName"
          label="Store name"
          placeholder="e.g. Aling Nena Store"
          required
          value={storeName}
          onChange={(e) => setStoreName(e.target.value)}
        />
        <Input
          id="email"
          type="email"
          label="Email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          id="password"
          type="password"
          label="Password"
          autoComplete="new-password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <p className="text-bad text-sm">{error}</p>}
        <Button type="submit" fullWidth loading={loading}>
          Create store
        </Button>
      </form>

      <p className="text-sm mt-6 text-center">
        <Link href="/login" className="text-accent">
          Already have an account? Log in
        </Link>
      </p>
    </div>
  );
}
