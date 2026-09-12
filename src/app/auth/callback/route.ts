import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureStoreForUser } from "@/lib/services/store";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    const supabase = createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      const fallbackName =
        (data.user.user_metadata?.pending_store_name as string | undefined) ?? "My Sari-Sari Store";
      const storeResult = await ensureStoreForUser(data.user.id, fallbackName);
      if (!storeResult.ok) {
        console.error("[auth/callback] ensureStoreForUser failed:", storeResult.error);
        return NextResponse.redirect(`${origin}/login?error=store_setup_failed`);
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
