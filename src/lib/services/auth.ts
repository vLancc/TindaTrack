"use server";

import { createClient } from "@/lib/supabase/server";
import { toFriendlyMessage } from "@/lib/utils/errors";
import { ensureStoreForUser } from "@/lib/services/store";

export interface SignUpInput {
  storeName: string;
  email: string;
  password: string;
}

export async function signUp(
  input: SignUpInput
): Promise<{ ok: true; needsEmailConfirmation: boolean } | { ok: false; error: string }> {
  try {
    const supabase = createClient();

    if (!input.storeName.trim()) return { ok: false, error: "Store name is required." };
    if (input.password.length < 6) {
      return { ok: false, error: "Password must be at least 6 characters." };
    }

    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: { data: { pending_store_name: input.storeName.trim() } },
    });

    if (error) {
      console.error("[signUp] supabase.auth.signUp failed:", error);
      return { ok: false, error: toFriendlyMessage(error) };
    }

    // If email confirmation is off, we get a session immediately and can
    // create the store right now. Otherwise this happens in /auth/callback
    // after the user clicks the confirmation link.
    if (data.session && data.user) {
      const storeResult = await ensureStoreForUser(data.user.id, input.storeName.trim());
      if (!storeResult.ok) {
        console.error("[signUp] ensureStoreForUser failed:", storeResult.error);
        return { ok: false, error: toFriendlyMessage(storeResult.error) };
      }
    }

    return { ok: true, needsEmailConfirmation: !data.session };
  } catch (error) {
    console.error("[signUp] unexpected exception:", error);
    return { ok: false, error: toFriendlyMessage(error) };
  }
}

export async function signIn(
  email: string,
  password: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    console.error("[signIn] failed:", error);
    if (error.message.toLowerCase().includes("invalid login credentials")) {
      return { ok: false, error: "Incorrect email or password." };
    }
    return { ok: false, error: toFriendlyMessage(error) };
  }
  return { ok: true };
}

export async function signOut(): Promise<void> {
  const supabase = createClient();
  await supabase.auth.signOut();
}

export async function requestPasswordReset(
  email: string,
  redirectTo: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo,
  });
  if (error) return { ok: false, error: toFriendlyMessage(error) };
  return { ok: true };
}

export async function updatePassword(
  newPassword: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = createClient();
  if (newPassword.length < 6) {
    return { ok: false, error: "Password must be at least 6 characters." };
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, error: toFriendlyMessage(error) };
  return { ok: true };
}
