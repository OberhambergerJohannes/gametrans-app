import "server-only";
import { and, eq, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { codigoPorte, ETIQUETA_SERVICIO, type EstadoPorte, type TipoServicio } from "@/modules/portes/codigos";

/** E1a/E1b/E2: the porte being rated, as its client sees it. */
export async function porteParaValorar(porteId: number, clienteId: number) {
  const [fila] = await db()
    .select({
      porteId: schema.portes.id,
      creadoEn: schema.portes.creadoEn,
      estado: schema.portes.estadoActual,
      origen: schema.ordenesCarga.origen,
      destino: schema.ordenesCarga.destino,
      tipoServicio: schema.ordenesCarga.tipoServicio,
      fechaTransporte: schema.ordenesCarga.fechaTransporte,
      fechaEntrega: schema.ordenesCarga.fechaEntrega,
      cliente: schema.clientes.nombre,
    })
    .from(schema.ordenesCarga)
    .innerJoin(schema.portes, eq(schema.portes.id, schema.ordenesCarga.porteId))
    .innerJoin(schema.clientes, eq(schema.clientes.id, schema.ordenesCarga.clienteId))
    .where(and(eq(schema.ordenesCarga.porteId, porteId), eq(schema.ordenesCarga.clienteId, clienteId)))
    .limit(1);
  if (!fila) return null;
  const [encuesta] = await db()
    .select({ valoracion: schema.encuestas.valoracion, comentario: schema.encuestas.comentario })
    .from(schema.encuestas)
    .where(and(eq(schema.encuestas.porteId, porteId), eq(schema.encuestas.clienteId, clienteId)))
    .limit(1);
  return { ...fila, estado: fila.estado as EstadoPorte, encuesta: encuesta ?? null };
}

/* ───────────────────────────── G4: resultados e informes ───────────────────────────── */

export type FiltrosEncuestas = { desde?: string; hasta?: string; clienteId?: number; tipoServicio?: TipoServicio };

type Params = Record<string, string | string[] | undefined>;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function leerFiltrosEncuestas(p: Params): FiltrosEncuestas {
  const desde = uno(p.desde);
  const hasta = uno(p.hasta);
  const cliente = uno(p.cliente);
  const tipo = uno(p.servicio);
  return {
    desde: desde && FECHA.test(desde) ? desde : undefined,
    hasta: hasta && FECHA.test(hasta) ? hasta : undefined,
    clienteId: cliente && /^\d+$/.test(cliente) ? Number(cliente) : undefined,
    tipoServicio: tipo && tipo in ETIQUETA_SERVICIO ? (tipo as TipoServicio) : undefined,
  };
}

const dia = (col: SQL) => sql`(${col} AT TIME ZONE 'Europe/Madrid')::date`;

export type ComentarioEncuesta = {
  id: number;
  fecha: Date;
  valoracion: number;
  comentario: string | null;
  porteId: number;
  porteCreadoEn: Date;
  cliente: string;
  tipoServicio: TipoServicio;
  anotadaPorPersonal: boolean;
};

export type Estadisticas = {
  media: number | null;
  total: number;
  /** Surveys answered / (client, porte) pairs that could be rated in the period. */
  tasaRespuesta: number | null;
  posibles: number;
  anotadas: number;
  porServicio: { tipo: TipoServicio; media: number | null; total: number }[];
  comentarios: ComentarioEncuesta[];
};

/** CU-020 / CU-021: filtered results, global average and average per service type (RQF-008). */
export async function estadisticasEncuestas(f: FiltrosEncuestas): Promise<Estadisticas> {
  const c: SQL[] = [];
  if (f.desde) c.push(sql`${dia(sql`e.fecha`)} >= ${f.desde}::date`);
  if (f.hasta) c.push(sql`${dia(sql`e.fecha`)} <= ${f.hasta}::date`);
  if (f.clienteId) c.push(sql`e.cliente_id = ${f.clienteId}`);
  if (f.tipoServicio) c.push(sql`o.tipo_servicio = ${f.tipoServicio}`);

  const filas = (await db().execute(sql`
    SELECT e.id, e.fecha, e.valoracion, e.comentario, e.porte_id, p.creado_en AS porte_creado_en,
           (e.registrada_por IS NOT NULL) AS anotada,
           cl.nombre AS cliente, o.tipo_servicio
      FROM encuestas e
      JOIN portes p ON p.id = e.porte_id
      JOIN clientes cl ON cl.id = e.cliente_id
      JOIN LATERAL (SELECT x.tipo_servicio FROM ordenes_carga x
                     WHERE x.porte_id = e.porte_id AND x.cliente_id = e.cliente_id
                     ORDER BY x.id LIMIT 1) o ON true
      ${c.length ? sql`WHERE ${sql.join(c, sql` AND `)}` : sql``}
     ORDER BY e.fecha DESC
     LIMIT 2000`)) as unknown as {
    id: number;
    fecha: Date;
    valoracion: number;
    comentario: string | null;
    porte_id: number;
    porte_creado_en: Date;
    cliente: string;
    tipo_servicio: TipoServicio;
    anotada: boolean;
  }[];

  const p: SQL[] = [sql`p.estado_actual = 'COMPLETADO'`];
  if (f.desde) p.push(sql`${dia(sql`ce.fecha`)} >= ${f.desde}::date`);
  if (f.hasta) p.push(sql`${dia(sql`ce.fecha`)} <= ${f.hasta}::date`);
  if (f.clienteId) p.push(sql`o.cliente_id = ${f.clienteId}`);
  if (f.tipoServicio) p.push(sql`o.tipo_servicio = ${f.tipoServicio}`);
  const [{ posibles }] = (await db().execute(sql`
    SELECT count(DISTINCT (o.porte_id, o.cliente_id))::int AS posibles
      FROM ordenes_carga o
      JOIN portes p ON p.id = o.porte_id
      JOIN LATERAL (SELECT fecha FROM cambios_estado
                     WHERE porte_id = p.id AND estado = 'COMPLETADO'
                     ORDER BY fecha DESC LIMIT 1) ce ON true
     WHERE ${sql.join(p, sql` AND `)}`)) as unknown as { posibles: number }[];

  const comentarios: ComentarioEncuesta[] = filas.map((r) => ({
    id: r.id,
    fecha: new Date(r.fecha),
    valoracion: r.valoracion,
    comentario: r.comentario,
    porteId: r.porte_id,
    porteCreadoEn: new Date(r.porte_creado_en),
    cliente: r.cliente,
    tipoServicio: r.tipo_servicio,
    anotadaPorPersonal: r.anotada,
  }));
  const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const tipos = Object.keys(ETIQUETA_SERVICIO) as TipoServicio[];
  return {
    media: media(comentarios.map((x) => x.valoracion)),
    total: comentarios.length,
    posibles,
    anotadas: comentarios.filter((x) => x.anotadaPorPersonal).length,
    tasaRespuesta: posibles > 0 ? Math.min(1, comentarios.length / posibles) : null,
    porServicio: tipos.map((tipo) => {
      const v = comentarios.filter((x) => x.tipoServicio === tipo).map((x) => x.valoracion);
      return { tipo, media: media(v), total: v.length };
    }),
    comentarios,
  };
}

/** G4: completed (porte, client) pairs still without a survey, for staff to write down a phone answer. */
export async function encuestasSinResponder() {
  const filas = (await db().execute(sql`
    SELECT DISTINCT o.porte_id, o.cliente_id, p.creado_en, cl.nombre AS cliente, o.origen, o.destino
      FROM ordenes_carga o
      JOIN portes p ON p.id = o.porte_id
      JOIN clientes cl ON cl.id = o.cliente_id
     WHERE p.estado_actual = 'COMPLETADO'
       AND NOT EXISTS (SELECT 1 FROM encuestas e WHERE e.porte_id = o.porte_id AND e.cliente_id = o.cliente_id)
     ORDER BY o.porte_id DESC
     LIMIT 200`)) as unknown as {
    porte_id: number;
    cliente_id: number;
    creado_en: Date;
    cliente: string;
    origen: string;
    destino: string;
  }[];
  return filas.map((f) => ({
    valor: `${f.porte_id}:${f.cliente_id}`,
    etiqueta: `${codigoPorte(f.porte_id, new Date(f.creado_en))} · ${f.cliente} · ${f.origen} → ${f.destino}`,
  }));
}
