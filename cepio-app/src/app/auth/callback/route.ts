import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { normalizeReferralCode } from "@/lib/referral";

function sanitizeRedirectPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/";
  }
  return rawNext;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextPath = sanitizeRedirectPath(requestUrl.searchParams.get("next"));
  const queryRef = normalizeReferralCode(requestUrl.searchParams.get("ref"));

  const redirectUrl = new URL(nextPath, requestUrl.origin);

  if (!code) {
    redirectUrl.searchParams.set("auth_error", "missing_code");
    return NextResponse.redirect(redirectUrl);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    redirectUrl.searchParams.set("auth_error", "missing_env");
    return NextResponse.redirect(redirectUrl);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: sessionData, error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError || !sessionData.user) {
    redirectUrl.searchParams.set("auth_error", "exchange_failed");
    return NextResponse.redirect(redirectUrl);
  }

  const user = sessionData.user;
  const metaRef = normalizeReferralCode(
    typeof user.user_metadata?.pending_referral_code === "string"
      ? user.user_metadata.pending_referral_code
      : null
  );

  const pendingRef = queryRef || metaRef;

  if (pendingRef) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("referred_by_user_id")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile?.referred_by_user_id) {
      const { data: refRes, error: rpcError } = await supabase.rpc(
        "attach_referral_code",
        { p_ref_code: pendingRef }
      );

      if (!rpcError && refRes?.ok) {
        redirectUrl.searchParams.set("ref_linked", "1");
      } else if (!rpcError && refRes?.ok === false) {
        redirectUrl.searchParams.set("ref_status", "skipped");
      }
    }

    if (metaRef) {
      await supabase.auth.updateUser({
        data: { pending_referral_code: null },
      });
    }
  }

  return NextResponse.redirect(redirectUrl);
}
