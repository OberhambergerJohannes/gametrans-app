import "server-only";
import { and, desc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { buscarPalabras, contiene } from "@/lib/busqueda";
import { codigoAlbaran, codigoOrden, codigoPorte, ETIQUETA_SERVICIO, idDesdeCodigo } from "@/modules/portes/codigos";
import type { DatosAlbaranPdf, DatosOrdenPdf } from "./pdf";

/** G2: one load order with its porte, client, carrier and linked delivery note. */
export async function ordenCompleta(ordenId: number) {
  const [fila] = await db()
    .select({
      orden: schema.ordenesCarga,
      porte: schema.portes,
      cliente: schema.clientes,
      transportista: schema.transportistas,
    })
    .from(schema.ordenesCarga)
    .innerJoin(schema.portes, eq(schema.portes.id, schema.ordenesCarga.porteId))
    .innerJoin(schema.clientes, eq(schema.clientes.id, schema.ordenesCarga.clienteId))
    .leftJoin(schema.transportistas, eq(schema.transportistas.id, schema.ordenesCarga.transportistaId))
    .where(eq(schema.ordenesCarga.id, ordenId))
    .limit(1);
  if (!fila) return null;
  const [albaran] = await db()
    .select()
    .from(schema.albaranes)
    .where(and(eq(schema.albaranes.porteId, fila.porte.id), eq(schema.albaranes.clienteId, fila.cliente.id)))
    .limit(1);
  return { ...fila, albaran: albaran ?? null };
}

export type OrdenCompleta = NonNullable<Awaited<ReturnType<typeof ordenCompleta>>>;

export function datosPdfOrden(o: OrdenCompleta): DatosOrdenPdf {
  return {
    codigoOrden: codigoOrden(o.orden.id, o.orden.creadoEn),
    codigoPorte: codigoPorte(o.porte.id, o.porte.creadoEn),
    tipoServicio: ETIQUETA_SERVICIO[o.orden.tipoServicio],
    fechaTransporte: o.orden.fechaTransporte,
    fechaEntrega: o.orden.fechaEntrega,
    fechaEmision: o.orden.creadoEn,
    observaciones: o.orden.observaciones,
    chofer: o.orden.chofer,
    origen: o.orden.origen,
    destino: o.orden.destino,
    mercancia: o.orden.mercancia,
    matriculaTractora: o.orden.matriculaTractora,
    matriculaRemolque: o.orden.matriculaRemolque,
    precioTransportista: o.orden.precioTransportista,
    transportista: o.transportista,
    cliente: o.cliente,
    datosAdicionales: (o.orden.datosAdicionales ?? {}) as Record<string, unknown>,
  };
}

/** A delivery note with what its PDF and its access check need. */
export async function albaranCompleto(albaranId: number) {
  const [fila] = await db()
    .select({
      albaran: schema.albaranes,
      porte: schema.portes,
      cliente: schema.clientes,
      orden: schema.ordenesCarga,
      transportista: schema.transportistas,
    })
    .from(schema.albaranes)
    .innerJoin(schema.portes, eq(schema.portes.id, schema.albaranes.porteId))
    .innerJoin(schema.clientes, eq(schema.clientes.id, schema.albaranes.clienteId))
    .leftJoin(
      schema.ordenesCarga,
      and(eq(schema.ordenesCarga.porteId, schema.albaranes.porteId), eq(schema.ordenesCarga.clienteId, schema.albaranes.clienteId)),
    )
    .leftJoin(schema.transportistas, eq(schema.transportistas.id, schema.ordenesCarga.transportistaId))
    .where(eq(schema.albaranes.id, albaranId))
    .limit(1);
  return fila ?? null;
}

export function datosPdfAlbaran(a: NonNullable<Awaited<ReturnType<typeof albaranCompleto>>>): DatosAlbaranPdf {
  return {
    codigoAlbaran: codigoAlbaran(a.albaran.id, a.albaran.creadoEn),
    codigoPorte: codigoPorte(a.porte.id, a.porte.creadoEn),
    fecha: a.albaran.fecha,
    mercancia: a.albaran.mercancia,
    destinatario: a.albaran.destinatario,
    participantes: a.albaran.participantes,
    origen: a.orden?.origen ?? "—",
    destino: a.orden?.destino ?? "—",
    cliente: a.cliente.nombre,
    transportista: a.transportista ? `${a.transportista.nombre} (${a.transportista.cif})` : null,
    datosAdicionales: (a.albaran.datosAdicionales ?? {}) as Record<string, unknown>,
  };
}

/* ───────────────────────────── Listados G2 / G7 (CU-018) ───────────────────────────── */

export type FiltrosDocumentos = { clienteId?: number; transportistaId?: number; desde?: string; hasta?: string; q?: string };

type Params = Record<string, string | string[] | undefined>;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const entero = (v?: string) => (v && /^\d+$/.test(v) ? Number(v) : undefined);

export function leerFiltrosDocumentos(p: Params): FiltrosDocumentos {
  const desde = uno(p.desde);
  const hasta = uno(p.hasta);
  return {
    clienteId: entero(uno(p.cliente)),
    transportistaId: entero(uno(p.transportista)),
    desde: desde && FECHA.test(desde) ? desde : undefined,
    hasta: hasta && FECHA.test(hasta) ? hasta : undefined,
    q: uno(p.q)?.slice(0, 100),
  };
}

const diaMadrid = (col: SQL | unknown) => sql`(${col} AT TIME ZONE 'Europe/Madrid')::date`;

export async function listarOrdenes(f: FiltrosDocumentos) {
  const o = schema.ordenesCarga;
  const c: (SQL | undefined)[] = [];
  if (f.clienteId) c.push(eq(o.clienteId, f.clienteId));
  if (f.transportistaId) c.push(eq(o.transportistaId, f.transportistaId));
  if (f.desde) c.push(gte(diaMadrid(o.fechaTransporte), sql`${f.desde}::date`));
  if (f.hasta) c.push(lte(diaMadrid(o.fechaTransporte), sql`${f.hasta}::date`));
  c.push(
    buscarPalabras(f.q, (w) => {
      const partes = [contiene(o.origen, w), contiene(o.destino, w), contiene(o.mercancia, w), contiene(schema.clientes.nombre, w)];
      const id = idDesdeCodigo(w.texto);
      // «OC-…» is this order, «GT-…» its porte; a bare number may be either.
      if (id && !/^GT-/i.test(w.texto)) partes.push(eq(o.id, id));
      if (id && !/^OC-/i.test(w.texto)) partes.push(eq(o.porteId, id));
      return partes;
    }),
  );
  return db()
    .select({
      id: o.id,
      creadoEn: o.creadoEn,
      porteId: o.porteId,
      porteCreadoEn: schema.portes.creadoEn,
      estado: schema.portes.estadoActual,
      tipoServicio: o.tipoServicio,
      origen: o.origen,
      destino: o.destino,
      fechaTransporte: o.fechaTransporte,
      cliente: schema.clientes.nombre,
      transportista: schema.transportistas.nombre,
      enviadaEn: o.enviadaTransportistaEn,
    })
    .from(o)
    .innerJoin(schema.portes, eq(schema.portes.id, o.porteId))
    .innerJoin(schema.clientes, eq(schema.clientes.id, o.clienteId))
    .leftJoin(schema.transportistas, eq(schema.transportistas.id, o.transportistaId))
    .where(and(...c))
    .orderBy(desc(o.id))
    .limit(200);
}

export async function listarAlbaranes(f: FiltrosDocumentos) {
  const a = schema.albaranes;
  const o = schema.ordenesCarga;
  const c: (SQL | undefined)[] = [];
  if (f.clienteId) c.push(eq(a.clienteId, f.clienteId));
  if (f.transportistaId) c.push(eq(o.transportistaId, f.transportistaId));
  if (f.desde) c.push(gte(diaMadrid(a.fecha), sql`${f.desde}::date`));
  if (f.hasta) c.push(lte(diaMadrid(a.fecha), sql`${f.hasta}::date`));
  c.push(
    buscarPalabras(f.q, (w) => {
      const partes = [
        contiene(a.mercancia, w),
        contiene(a.destinatario, w),
        contiene(a.participantes, w),
        contiene(schema.clientes.nombre, w),
        contiene(schema.transportistas.nombre, w),
        contiene(o.origen, w),
        contiene(o.destino, w),
      ];
      const id = idDesdeCodigo(w.texto);
      if (id && /^AL-|^\d+$/i.test(w.texto)) partes.push(eq(a.id, id));
      return partes;
    }),
  );
  return db()
    .select({
      id: a.id,
      fecha: a.fecha,
      mercancia: a.mercancia,
      destinatario: a.destinatario,
      participantes: a.participantes,
      creadoEn: a.creadoEn,
      ordenCreadoEn: o.creadoEn,
      escaneado: sql<boolean>`${a.archivoPath} IS NOT NULL`,
      porteId: a.porteId,
      porteCreadoEn: schema.portes.creadoEn,
      ordenId: o.id,
      cliente: schema.clientes.nombre,
      transportista: schema.transportistas.nombre,
    })
    .from(a)
    .innerJoin(schema.portes, eq(schema.portes.id, a.porteId))
    .innerJoin(schema.clientes, eq(schema.clientes.id, a.clienteId))
    .leftJoin(o, and(eq(o.porteId, a.porteId), eq(o.clienteId, a.clienteId)))
    .leftJoin(schema.transportistas, eq(schema.transportistas.id, o.transportistaId))
    .where(and(...c))
    .orderBy(desc(a.fecha), desc(a.id))
    .limit(200);
}

/** G7 «Orden de carga» selector: orders without a delivery note first, newest first. */
export async function ordenesParaAlbaran() {
  const filas = (await db().execute(sql`
    SELECT o.id, o.creado_en, o.porte_id, p.creado_en AS porte_creado_en, o.origen, o.destino,
           cl.nombre AS cliente, t.nombre AS transportista, (a.id IS NOT NULL) AS con_albaran
      FROM ordenes_carga o
      JOIN portes p ON p.id = o.porte_id
      JOIN clientes cl ON cl.id = o.cliente_id
      LEFT JOIN transportistas t ON t.id = o.transportista_id
      LEFT JOIN albaranes a ON a.porte_id = o.porte_id AND a.cliente_id = o.cliente_id
     WHERE p.estado_actual <> 'CANCELADO'
     ORDER BY (a.id IS NOT NULL), o.id DESC
     LIMIT 300`)) as unknown as {
    id: number;
    creado_en: Date;
    porte_id: number;
    porte_creado_en: Date;
    origen: string;
    destino: string;
    cliente: string;
    transportista: string | null;
    con_albaran: boolean;
  }[];
  return filas.map((f) => ({
    id: f.id,
    etiqueta: `${codigoOrden(f.id, new Date(f.creado_en))} · ${codigoPorte(f.porte_id, new Date(f.porte_creado_en))} · ${f.cliente}`,
    participantes: [f.transportista, f.cliente, f.destino].filter(Boolean).join(" · "),
    conAlbaran: f.con_albaran,
  }));
}
