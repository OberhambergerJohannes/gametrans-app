import "server-only";
import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { buscarPalabras, contiene } from "@/lib/busqueda";
import { idDesdeCodigo, type EstadoPorte, type TipoServicio } from "./codigos";

/* ───────────────────────────────── Filtros ───────────────────────────────── */

export type FiltrosPortes = {
  estado?: EstadoPorte;
  desde?: string; // yyyy-mm-dd (fecha de transporte)
  hasta?: string;
  q?: string;
  clienteId?: number;
  pagina: number;
};

const ESTADOS = ["PENDIENTE", "EN_PROGRESO", "INCIDENTADO", "COMPLETADO", "CANCELADO"] as const;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

type Params = Record<string, string | string[] | undefined>;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

/** Reads the list filters from the URL, ignoring anything malformed (CU-002, CU-003). */
export function leerFiltros(p: Params): FiltrosPortes {
  const estado = uno(p.estado);
  const desde = uno(p.desde);
  const hasta = uno(p.hasta);
  const cliente = Number(uno(p.cliente));
  const pagina = Number(uno(p.pagina));
  return {
    estado: (ESTADOS as readonly string[]).includes(estado ?? "") ? (estado as EstadoPorte) : undefined,
    desde: desde && FECHA.test(desde) ? desde : undefined,
    hasta: hasta && FECHA.test(hasta) ? hasta : undefined,
    q: uno(p.q)?.slice(0, 100),
    clienteId: Number.isInteger(cliente) && cliente > 0 ? cliente : undefined,
    pagina: Number.isInteger(pagina) && pagina > 1 ? pagina : 1,
  };
}

/** SQL conditions on portes `p` and its first load order `o`. */
function condiciones(f: FiltrosPortes, buscarCliente: boolean): SQL[] {
  const c: SQL[] = [];
  if (f.estado) c.push(sql`p.estado_actual = ${f.estado}`);
  if (f.desde) c.push(sql`(o.fecha_transporte AT TIME ZONE 'Europe/Madrid')::date >= ${f.desde}::date`);
  if (f.hasta) c.push(sql`(o.fecha_transporte AT TIME ZONE 'Europe/Madrid')::date <= ${f.hasta}::date`);
  // CU-002 / CU-003: number, route («Sevilla Madrid», «Sevilla → Madrid»), goods or client.
  const busqueda = buscarPalabras(f.q, (w) => {
    const partes = [contiene(sql`o.origen`, w), contiene(sql`o.destino`, w), contiene(sql`o.mercancia`, w)];
    const id = idDesdeCodigo(w.texto.replace(/^#/, ""));
    if (id) partes.push(sql`p.id = ${id}`);
    if (buscarCliente) {
      partes.push(sql`EXISTS (SELECT 1 FROM ordenes_carga x JOIN clientes cx ON cx.id = x.cliente_id
                              WHERE x.porte_id = p.id AND (${contiene(sql`cx.nombre`, w)} OR ${contiene(sql`cx.email`, w)}))`);
    }
    return partes;
  });
  if (busqueda) c.push(busqueda);
  return c;
}

const donde = (c: SQL[]) => (c.length ? sql`WHERE ${sql.join(c, sql` AND `)}` : sql``);

/* ────────────────────────────── Listados ────────────────────────────── */

export type FilaPorte = {
  id: number;
  creadoEn: Date;
  estado: EstadoPorte;
  tuvoIncidencia: boolean;
  tipoServicio: TipoServicio;
  origen: string;
  destino: string;
  fechaTransporte: Date;
  fechaEntrega: Date | null;
  clientes: string;
  /** Client list only: this client has already rated the porte. */
  valorado?: boolean;
};

type FilaSql = {
  id: number;
  creado_en: Date;
  estado_actual: EstadoPorte;
  tuvo_incidencia: boolean;
  tipo_servicio: TipoServicio;
  origen: string;
  destino: string;
  fecha_transporte: Date;
  fecha_entrega: Date | null;
  clientes: string | null;
  total: string | number;
  valorado?: boolean;
};

const aFila = (r: FilaSql): FilaPorte => ({
  id: r.id,
  creadoEn: new Date(r.creado_en),
  estado: r.estado_actual,
  tuvoIncidencia: r.tuvo_incidencia,
  tipoServicio: r.tipo_servicio,
  origen: r.origen,
  destino: r.destino,
  fechaTransporte: new Date(r.fecha_transporte),
  fechaEntrega: r.fecha_entrega ? new Date(r.fecha_entrega) : null,
  clientes: r.clientes ?? "",
  valorado: r.valorado,
});

/** CU-002 / CU-010: a client's own portes only (REGN-009), using their own load order. */
export async function portesDelCliente(clienteId: number, f: FiltrosPortes): Promise<FilaPorte[]> {
  const c = [sql`o.cliente_id = ${clienteId}`, ...condiciones({ ...f, clienteId: undefined }, false)];
  const filas = (await db().execute(sql`
    SELECT p.id, p.creado_en, p.estado_actual, p.tuvo_incidencia,
           o.tipo_servicio, o.origen, o.destino, o.fecha_transporte, o.fecha_entrega, NULL AS clientes, 0 AS total,
           EXISTS (SELECT 1 FROM encuestas e WHERE e.porte_id = p.id AND e.cliente_id = o.cliente_id) AS valorado
      FROM ordenes_carga o
      JOIN portes p ON p.id = o.porte_id
      ${donde(c)}
     ORDER BY p.creado_en DESC, p.id DESC
     LIMIT 300`)) as unknown as FilaSql[];
  return filas.map(aFila);
}

export const POR_PAGINA = 15;

/** CU-003: global list for staff, filtered by client, date and state (RQG-011). */
export async function portesGestion(f: FiltrosPortes): Promise<{ filas: FilaPorte[]; total: number }> {
  const c = condiciones(f, true);
  if (f.clienteId) {
    c.push(sql`EXISTS (SELECT 1 FROM ordenes_carga x WHERE x.porte_id = p.id AND x.cliente_id = ${f.clienteId})`);
  }
  const filas = (await db().execute(sql`
    SELECT p.id, p.creado_en, p.estado_actual, p.tuvo_incidencia,
           o.tipo_servicio, o.origen, o.destino, o.fecha_transporte, o.fecha_entrega,
           (SELECT string_agg(DISTINCT cl.nombre, ', ')
              FROM ordenes_carga oc JOIN clientes cl ON cl.id = oc.cliente_id
             WHERE oc.porte_id = p.id) AS clientes,
           count(*) OVER () AS total
      FROM portes p
      JOIN LATERAL (SELECT * FROM ordenes_carga x WHERE x.porte_id = p.id ORDER BY x.id LIMIT 1) o ON true
      ${donde(c)}
     ORDER BY p.id DESC
     LIMIT ${POR_PAGINA} OFFSET ${(f.pagina - 1) * POR_PAGINA}`)) as unknown as FilaSql[];
  return { filas: filas.map(aFila), total: filas.length ? Number(filas[0].total) : 0 };
}

/** Same filters, no pagination: what "Exportar a Meribia" exports (CU-005). */
export async function idsPortesFiltrados(f: FiltrosPortes): Promise<number[]> {
  const c = condiciones(f, true);
  if (f.clienteId) {
    c.push(sql`EXISTS (SELECT 1 FROM ordenes_carga x WHERE x.porte_id = p.id AND x.cliente_id = ${f.clienteId})`);
  }
  const filas = (await db().execute(sql`
    SELECT p.id FROM portes p
      JOIN LATERAL (SELECT * FROM ordenes_carga x WHERE x.porte_id = p.id ORDER BY x.id LIMIT 1) o ON true
      ${donde(c)}
     ORDER BY p.id`)) as unknown as { id: number }[];
  return filas.map((r) => r.id);
}

export async function listaClientes() {
  return db()
    .select({ id: schema.clientes.id, nombre: schema.clientes.nombre, email: schema.clientes.email, domicilioCargas: schema.clientes.domicilioCargas })
    .from(schema.clientes)
    .orderBy(asc(schema.clientes.nombre))
    .limit(1000);
}

export async function listaTransportistas() {
  return db().select().from(schema.transportistas).orderBy(asc(schema.transportistas.nombre));
}

/* ────────────────────────────── Detalle ────────────────────────────── */

export async function historialPorte(porteId: number) {
  return db()
    .select({
      id: schema.cambiosEstado.id,
      fecha: schema.cambiosEstado.fecha,
      estado: schema.cambiosEstado.estado,
      comentario: schema.cambiosEstado.comentario,
      autor: schema.empleados.nombre,
    })
    .from(schema.cambiosEstado)
    .leftJoin(schema.empleados, eq(schema.empleados.usuarioId, schema.cambiosEstado.autorId))
    .where(eq(schema.cambiosEstado.porteId, porteId))
    .orderBy(desc(schema.cambiosEstado.fecha), desc(schema.cambiosEstado.id));
}

/** CU-029 + G1/G2: everything staff need about one porte, including every client's contact data. */
export async function detallePorteGestion(porteId: number) {
  const [porte] = await db().select().from(schema.portes).where(eq(schema.portes.id, porteId)).limit(1);
  if (!porte) return null;
  const [ordenes, historial, albaranes] = await Promise.all([
    db()
      .select({
        orden: schema.ordenesCarga,
        cliente: schema.clientes,
        cuenta: schema.usuarios.email,
        transportista: schema.transportistas,
      })
      .from(schema.ordenesCarga)
      .innerJoin(schema.clientes, eq(schema.clientes.id, schema.ordenesCarga.clienteId))
      .leftJoin(schema.usuarios, eq(schema.usuarios.id, schema.clientes.usuarioId))
      .leftJoin(schema.transportistas, eq(schema.transportistas.id, schema.ordenesCarga.transportistaId))
      .where(eq(schema.ordenesCarga.porteId, porteId))
      .orderBy(asc(schema.ordenesCarga.id)),
    historialPorte(porteId),
    db().select().from(schema.albaranes).where(eq(schema.albaranes.porteId, porteId)),
  ]);
  return { porte, ordenes, historial, albaranes };
}

/** C4/C5: one porte as its client sees it, or null if it is not theirs (REGN-009). */
export async function detallePorteCliente(clienteId: number, porteId: number) {
  const [fila] = await db()
    .select({ porte: schema.portes, orden: schema.ordenesCarga, cliente: schema.clientes })
    .from(schema.ordenesCarga)
    .innerJoin(schema.portes, eq(schema.portes.id, schema.ordenesCarga.porteId))
    .innerJoin(schema.clientes, eq(schema.clientes.id, schema.ordenesCarga.clienteId))
    .where(and(eq(schema.ordenesCarga.porteId, porteId), eq(schema.ordenesCarga.clienteId, clienteId)))
    .limit(1);
  if (!fila) return null;
  const [historial, [albaran], [encuesta]] = await Promise.all([
    historialPorte(porteId),
    db()
      .select({ id: schema.albaranes.id, fecha: schema.albaranes.fecha, creadoEn: schema.albaranes.creadoEn })
      .from(schema.albaranes)
      .where(and(eq(schema.albaranes.porteId, porteId), eq(schema.albaranes.clienteId, clienteId)))
      .limit(1),
    db()
      .select({ valoracion: schema.encuestas.valoracion, fecha: schema.encuestas.fecha })
      .from(schema.encuestas)
      .where(and(eq(schema.encuestas.porteId, porteId), eq(schema.encuestas.clienteId, clienteId)))
      .limit(1),
  ]);
  return { ...fila, historial, albaran: albaran ?? null, encuesta: encuesta ?? null };
}

/* ─────────────────────────── Recuentos y paneles ─────────────────────────── */

export type Recuentos = Record<EstadoPorte, number> & { TODOS: number };

const recuentosVacios = (): Recuentos => ({ PENDIENTE: 0, EN_PROGRESO: 0, INCIDENTADO: 0, COMPLETADO: 0, CANCELADO: 0, TODOS: 0 });

/** Tab counters (G1 «Pendientes 4 · En progreso 6…», C4 «Todos 5 · Pendientes 1…»). */
export async function recuentoEstados(clienteId?: number): Promise<Recuentos> {
  const filas = (await db().execute(
    clienteId
      ? sql`SELECT p.estado_actual AS estado, count(DISTINCT p.id)::int AS n
              FROM portes p JOIN ordenes_carga o ON o.porte_id = p.id
             WHERE o.cliente_id = ${clienteId} GROUP BY 1`
      : sql`SELECT estado_actual AS estado, count(*)::int AS n FROM portes GROUP BY 1`,
  )) as unknown as { estado: EstadoPorte; n: number }[];
  const r = recuentosVacios();
  for (const f of filas) {
    r[f.estado] = f.n;
    r.TODOS += f.n;
  }
  return r;
}

/** Porte (with its first load order) of the «En curso e incidencias» board (G3). */
export type PorteEnCurso = FilaPorte & {
  chofer: string | null;
  ultimoComentario: string | null;
  ultimoCambio: Date;
  conRetraso: boolean;
};

/**
 * G3 — CU-007/CU-009: portes on the road. «Salieron hoy» counts portes that
 * went EN_PROGRESO today; a delivery is late when its expected time has passed
 * or the porte is incidentado on the day it should arrive.
 */
export async function panelEnCurso() {
  const filas = (await db().execute(sql`
    SELECT p.id, p.creado_en, p.estado_actual, p.tuvo_incidencia,
           o.tipo_servicio, o.origen, o.destino, o.fecha_transporte, o.fecha_entrega, o.chofer,
           (SELECT string_agg(DISTINCT cl.nombre, ', ')
              FROM ordenes_carga oc JOIN clientes cl ON cl.id = oc.cliente_id
             WHERE oc.porte_id = p.id) AS clientes,
           u.comentario AS ultimo_comentario, u.fecha AS ultimo_cambio,
           0 AS total
      FROM portes p
      JOIN LATERAL (SELECT * FROM ordenes_carga x WHERE x.porte_id = p.id ORDER BY x.id LIMIT 1) o ON true
      JOIN LATERAL (SELECT comentario, fecha FROM cambios_estado c WHERE c.porte_id = p.id
                     ORDER BY c.fecha DESC, c.id DESC LIMIT 1) u ON true
     WHERE p.estado_actual IN ('EN_PROGRESO', 'INCIDENTADO')
     ORDER BY (p.estado_actual = 'INCIDENTADO') DESC, o.fecha_entrega NULLS LAST, p.id`)) as unknown as (FilaSql & {
    chofer: string | null;
    ultimo_comentario: string | null;
    ultimo_cambio: Date;
  })[];

  const [cifras] = (await db().execute(sql`
    SELECT
      -- Still on the road and first set in progress today (a resumed incident is not a new departure).
      (SELECT count(*)::int FROM portes p
        WHERE p.estado_actual = 'EN_PROGRESO' AND p.eliminado_en IS NULL
          AND ((SELECT min(c.fecha) FROM cambios_estado c WHERE c.porte_id = p.id AND c.estado = 'EN_PROGRESO')
               AT TIME ZONE 'Europe/Madrid')::date = (now() AT TIME ZONE 'Europe/Madrid')::date) AS salieron_hoy,
      (SELECT count(*)::int FROM portes p
         JOIN LATERAL (SELECT fecha_entrega FROM ordenes_carga x WHERE x.porte_id = p.id ORDER BY x.id LIMIT 1) o ON true
        WHERE p.estado_actual IN ('EN_PROGRESO', 'INCIDENTADO', 'COMPLETADO')
          AND (o.fecha_entrega AT TIME ZONE 'Europe/Madrid')::date = (now() AT TIME ZONE 'Europe/Madrid')::date) AS entregas_hoy`)) as unknown as {
    salieron_hoy: number;
    entregas_hoy: number;
  }[];

  const ahora = Date.now();
  const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
  const portes: PorteEnCurso[] = filas.map((r) => {
    const f = aFila(r);
    const entregaHoy = f.fechaEntrega?.toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }) === hoy;
    return {
      ...f,
      chofer: r.chofer,
      ultimoComentario: r.ultimo_comentario,
      ultimoCambio: new Date(r.ultimo_cambio),
      conRetraso: Boolean(f.fechaEntrega && (f.fechaEntrega.getTime() < ahora || (entregaHoy && f.estado === "INCIDENTADO"))),
    };
  });
  return {
    portes,
    enProgreso: portes.filter((p) => p.estado === "EN_PROGRESO").length,
    incidentados: portes.filter((p) => p.estado === "INCIDENTADO").length,
    salieronHoy: cifras?.salieron_hoy ?? 0,
    entregasHoy: cifras?.entregas_hoy ?? 0,
    conRetraso: portes.filter((p) => p.conRetraso).length,
  };
}

/** G1 «Cliente» card: is it a registered account, how many portes before this one and when. */
export async function fichaCliente(clienteId: number, porteActual: number) {
  const [f] = (await db().execute(sql`
    SELECT count(DISTINCT p.id)::int AS anteriores, max(p.creado_en) AS ultimo
      FROM ordenes_carga o JOIN portes p ON p.id = o.porte_id
     WHERE o.cliente_id = ${clienteId} AND p.id <> ${porteActual} AND p.eliminado_en IS NULL`)) as unknown as { anteriores: number; ultimo: Date | null }[];
  return { anteriores: f?.anteriores ?? 0, ultimo: f?.ultimo ? new Date(f.ultimo) : null };
}
