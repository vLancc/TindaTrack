import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";

// Idempotent: safe to call every time a user lands post-confirmation, or
// as a self-heal from getStoreContext(). Only creates a store if this user
// doesn't already belong to one.
//
// IMPORTANT: the stores row's id is generated here (not left to the
// database default) specifically so we never need to SELECT it back
// immediately after inserting it. Postgres RLS filters INSERT...RETURNING
// through the table's SELECT policy, and the "stores" SELECT policy
// requires a matching store_members row — which doesn't exist yet at this
// point in the flow. Selecting the row back here would return zero rows
// under RLS even though the insert itself succeeded, and any code that
// depended on getting the row back would incorrectly conclude the insert
// failed. Supplying the id upfront sidesteps that entirely. Both inserts
// pass their respective WITH CHECK clauses because they key off the
// authenticated user's own id (owner_id = auth.uid() / user_id = auth.uid()),
// not off any pre-existing membership row — no RLS policy changes needed.
export async function ensureStoreForUser(
  userId: string,
  fallbackName: string
): Promise<{ ok: true } | { ok: false; error: unknown }> {
  const supabase = createClient();

  const { data: existing, error: existingError } = await supabase
    .from("store_members")
    .select("id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  if (existingError) {
    console.error("[ensureStoreForUser] membership lookup failed:", existingError);
    return { ok: false, error: existingError };
  }
  if (existing) return { ok: true };

  const storeId = randomUUID();

  const { error: storeError } = await supabase
    .from("stores")
    .insert({ id: storeId, owner_id: userId, name: fallbackName || "My Sari-Sari Store" });

  if (storeError) {
    console.error("[ensureStoreForUser] store insert failed:", storeError);
    return { ok: false, error: storeError };
  }

  const { error: memberError } = await supabase.from("store_members").insert({
    store_id: storeId,
    user_id: userId,
    role: "owner",
  });

  if (memberError) {
    console.error("[ensureStoreForUser] store_members insert failed:", memberError);
    return { ok: false, error: memberError };
  }

  return { ok: true };
}
