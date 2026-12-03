import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { procesarNotificaciones } from "@/modules/notificaciones/outbox";

export const maxDuration = 60;

/** Called every minute by pg_cron (via pg_net) when emails are waiting (RQF-006, RQNF-008). */
export async function POST(request: Request) {
  const recibido = Buffer.from(request.headers.get("authorization") ?? "");
  const esperado = Buffer.from(`Bearer ${env().CRON_SECRET}`);
  if (recibido.length !== esperado.length || !timingSafeEqual(recibido, esperado)) {
    return Response.json({ error: "no autorizado" }, { status: 401 });
  }
  const resultado = await procesarNotificaciones({ limite: 25 });
  return Response.json(resultado, { headers: { "cache-control": "no-store" } });
}
