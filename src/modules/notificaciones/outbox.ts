import "server-only";
import { sql } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { supabaseAdmin } from "@/lib/supabase/server";
import { enviarCorreo } from "./brevo";

type NuevaNotificacion = typeof schema.notificaciones.$inferInsert;

const MAX_INTENTOS = 6;
/** Lease while a worker is sending, so the immediate send and the cron never send twice. */
const LEASE = "2 minutes";

/**
 * Queues emails inside the caller's transaction (outbox pattern): they exist
 * only if the business change commits (RQF-007), and a sending failure can
 * never roll that change back (RQF-006, REGN-007).
 */
export async function encolar(tx: Tx, notificaciones: NuevaNotificacion[]): Promise<number[]> {
  if (notificaciones.length === 0) return [];
  const filas = await tx
    .insert(schema.notificaciones)
    .values(notificaciones)
    .returning({ id: schema.notificaciones.id });
  return filas.map((f) => f.id);
}

type FilaReclamada = {
  id: number;
  destinatario: string;
  asunto: string;
  html: string;
  texto: string;
  adjuntos: { path: string; nombre: string }[];
  intentos: number;
};

export type ResultadoProceso = { enviadas: number; fallidas: number; reintentar: number };

/**
 * Sends due emails. With `ids`, only those (used right after a commit);
 * without, the oldest due batch (used by the pg_cron retry job).
 */
export async function procesarNotificaciones(opts: { ids?: number[]; limite?: number } = {}) {
  const limite = opts.limite ?? 20;
  const filtroIds =
    opts.ids && opts.ids.length > 0
      ? sql`AND id IN (${sql.join(opts.ids.map((id) => sql`${id}`), sql`, `)})`
      : sql``;

  const reclamadas = (await db().execute(sql`
    UPDATE notificaciones
       SET proximo_intento_en = now() + ${LEASE}::interval
     WHERE id IN (
       SELECT id FROM notificaciones
        WHERE estado = 'PENDIENTE' AND proximo_intento_en <= now() ${filtroIds}
        ORDER BY proximo_intento_en
        LIMIT ${limite}
        FOR UPDATE SKIP LOCKED)
    RETURNING id, destinatario, asunto, html, texto, adjuntos, intentos
  `)) as unknown as FilaReclamada[];

  const resultado: ResultadoProceso = { enviadas: 0, fallidas: 0, reintentar: 0 };

  for (const n of reclamadas) {
    try {
      const adjuntos = await cargarAdjuntos(n.adjuntos ?? []);
      await enviarCorreo({ para: n.destinatario, asunto: n.asunto, html: n.html, texto: n.texto, adjuntos });
      await db().execute(sql`
        UPDATE notificaciones
           SET estado = 'ENVIADA', enviado_en = now(), intentos = intentos + 1, ultimo_error = NULL
         WHERE id = ${n.id}`);
      resultado.enviadas++;
    } catch (err) {
      const intentos = n.intentos + 1;
      const definitivo = intentos >= MAX_INTENTOS;
      // Backoff: 1, 2, 4, 8, 16 minutes.
      const espera = `${2 ** (intentos - 1)} minutes`;
      await db().execute(sql`
        UPDATE notificaciones
           SET intentos = ${intentos},
               ultimo_error = ${String(err instanceof Error ? err.message : err).slice(0, 1000)},
               estado = ${definitivo ? "FALLIDA" : "PENDIENTE"},
               proximo_intento_en = now() + ${espera}::interval
         WHERE id = ${n.id}`);
      if (definitivo) resultado.fallidas++;
      else resultado.reintentar++;
    }
  }
  return resultado;
}

async function cargarAdjuntos(adjuntos: { path: string; nombre: string }[]) {
  if (adjuntos.length === 0) return [];
  const storage = supabaseAdmin().storage.from("documentos");
  return Promise.all(
    adjuntos.map(async (a) => {
      const { data, error } = await storage.download(a.path);
      if (error || !data) throw new Error(`No se pudo leer el adjunto ${a.path}: ${error?.message}`);
      return { nombre: a.nombre, contenidoBase64: Buffer.from(await data.arrayBuffer()).toString("base64") };
    }),
  );
}
