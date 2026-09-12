import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/utils/errors";
import { ensureStoreForUser } from "@/lib/services/store";
import type { StoreRole } from "@/lib/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface StoreContext {
  userId: string;
  storeId: string;
  storeName: string;
  role: StoreRole;
}

interface MembershipRow {
  store_id: string;
  role: string;
  stores: { name: string } | null;
}

async function fetchMembership(
  supabase: SupabaseClient,
  userId: string
): Promise<MembershipRow | null> {
  const { data, error } = await supabase
    .from("store_members")
    .select("store_id, role, stores(name)")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  if (error) throw new AppError("Could not load your store.", "unknown");
  return data as unknown as MembershipRow | null;
}

// Phase 1 assumes one store per user (owner's own store, or the single
// store a cashier has been added to). Multi-store switching is out of scope.
//
// Self-healing: normally /auth/callback creates the store + owner
// membership right after email confirmation. But that step can be missed —
// the user closes the tab before the redirect finishes, confirms on a
// different device than the one that finishes the auth handshake, or an
// older session had signed up before this flow existed. Rather than making
// every one of those a dead end ("No store set up yet."), getStoreContext
// retries store creation itself, once, before giving up. ensureStoreForUser
// is idempotent (it checks for an existing membership before inserting),
// so calling it here even when /auth/callback already ran successfully is
// harmless — this never double-creates a store, and there's no redirect
// involved so there's no loop to worry about.
export async function getStoreContext(): Promise<StoreContext> {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new AppError("Not signed in.", "not_authenticated");

  let membership = await fetchMembership(supabase, user.id);

  if (!membership) {
    const fallbackName =
      (user.user_metadata?.pending_store_name as string | undefined) ?? "My Sari-Sari Store";

    const result = await ensureStoreForUser(user.id, fallbackName);
    if (!result.ok) {
      console.error("[getStoreContext] self-heal ensureStoreForUser failed:", result.error);
      throw new AppError("No store set up yet.", "no_store");
    }

    membership = await fetchMembership(supabase, user.id);
  }

  if (!membership) {
    // ensureStoreForUser reported success but the membership still isn't
    // visible — should not happen, but fail loudly rather than looping.
    console.error("[getStoreContext] store bootstrap reported success but membership is still missing", {
      userId: user.id,
    });
    throw new AppError("No store set up yet.", "no_store");
  }

  const storeName = membership.stores?.name ?? "My Store";

  return {
    userId: user.id,
    storeId: membership.store_id,
    storeName,
    role: membership.role as StoreRole,
  };
}
