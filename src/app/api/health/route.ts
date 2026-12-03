import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";

/** Liveness/readiness check used by the deploy pipeline's smoke test. */
export async function GET() {
  await connection();
  const inicio = Date.now();
  let baseDeDatos: "ok" | "error" = "ok";
  let detalle: string | undefined;
  try {
    await db().execute(sql`select 1`);
  } catch (err) {
    baseDeDatos = "error";
    detalle = err instanceof Error ? err.message.slice(0, 200) : "desconocido";
  }
  const ok = baseDeDatos === "ok";
  return Response.json(
    {
      estado: ok ? "ok" : "degradado",
      baseDeDatos,
      ...(detalle ? { detalle } : {}),
      latenciaMs: Date.now() - inicio,
      entorno: process.env.VERCEL_ENV ?? "local",
      version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? process.env.APP_VERSION ?? "dev",
    },
    { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
