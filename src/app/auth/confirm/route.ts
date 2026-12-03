import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Target of the links in Supabase Auth emails (password recovery, C3 step 2).
 * Exchanges the one-time token for a session, then continues to `siguiente`.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const siguiente = searchParams.get("siguiente") ?? "/";
  // Only same-site relative paths, to avoid open redirects.
  const destino = siguiente.startsWith("/") && !siguiente.startsWith("//") ? siguiente : "/";

  if (tokenHash && type) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) redirect(destino);
  }
  redirect("/recuperar-contrasena?error=enlace");
}
