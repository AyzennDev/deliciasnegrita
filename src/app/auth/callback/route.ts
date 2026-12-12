import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextPath =
    requestUrl.searchParams.get("next") === "/cuenta/nueva-contrasena"
      ? "/cuenta/nueva-contrasena"
      : "/panel";

  if (code) {
    const supabase = await createSupabaseServerClient(true);
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(nextPath, requestUrl.origin));
    }
  }

  return NextResponse.redirect(new URL("/login?error=invite", requestUrl.origin));
}
