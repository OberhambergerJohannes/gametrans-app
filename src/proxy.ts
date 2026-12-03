import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Runs before every page request:
 * 1. refreshes the Supabase session cookies;
 * 2. optimistic redirects for private areas (the authoritative check is the
 *    Data Access Layer in `modules/usuarios/sesion.ts`).
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const { pathname } = request.nextUrl;

  const privada = pathname.startsWith("/gestion") || pathname.startsWith("/mis-portes") || pathname.startsWith("/mi-cuenta");
  if (privada && !claims) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/acceder";
    destino.search = `?siguiente=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(destino);
  }
  const esEmpleado = (claims?.app_metadata as { rol?: string } | undefined)?.rol === "EMPLEADO";
  if (pathname.startsWith("/gestion") && claims && !esEmpleado) {
    return NextResponse.redirect(new URL("/mis-portes", request.url));
  }
  return response;
}

export const config = {
  matcher: [
    // Everything except static assets, images and machine endpoints.
    "/((?!_next/static|_next/image|api/health|api/internal|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
