/**
 * Initial data, idempotent. Never overwrites content that staff have edited.
 *   - Public website contents (CU-015) taken from the Penpot mockups / DAS
 *   - Demo carriers, demo staff and client accounts, demo portes
 *
 * Env: DIRECT_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY,
 *      DEMO_EMAIL_BASE (plus-addressing base), DEMO_ACCOUNTS_FILE (where to write credentials)
 */
import { randomBytes } from "node:crypto";
import { appendFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { CONTENIDOS_PREDETERMINADOS } from "../src/modules/contenidos/predeterminados";

const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Falta la variable ${k}`);
  return v;
};

const client = postgres(need("DIRECT_URL"), { max: 1, prepare: false });
const db = drizzle(client, { schema });
const supabase = createClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("SUPABASE_SECRET_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});

/* ─────────────────────────── Contenidos públicos ─────────────────────────── */

const CONTENIDOS: Record<string, unknown> = CONTENIDOS_PREDETERMINADOS;

async function sembrarContenidos() {
  for (const [clave, valor] of Object.entries(CONTENIDOS)) {
    await db.insert(schema.contenidos).values({ clave, valor }).onConflictDoNothing();
  }
  console.log(`  contenidos: ${Object.keys(CONTENIDOS).length} claves (sin sobrescribir cambios)`);
}

/* ─────────────────────────── Transportistas demo ─────────────────────────── */

/** Same names as the Penpot mockups, so the demo matches the prototype screens. */
const TRANSPORTISTAS = [
  { nombre: "Transportes Hnos. Ortega, S.L.", cif: "B91765432", telefono: "955123456", domicilio: "Pol. Ind. La Isla, nave 12 · 41703 Dos Hermanas (Sevilla)" },
  { nombre: "Logística Levante Express, S.L.", cif: "B46000002", telefono: "961000002", domicilio: "Calle del Puerto, 2 · 46024 Valencia" },
  { nombre: "Rafael Gil Moreno (autónomo)", cif: "28000003X", telefono: "600000003", domicilio: "Calle Feria, 3 · 41002 Sevilla" },
];

async function sembrarTransportistas(base: string) {
  for (const t of TRANSPORTISTAS) {
    await db
      .insert(schema.transportistas)
      .values({ ...t, email: alias(base, `transportista-${t.cif.toLowerCase()}`) })
      .onConflictDoNothing();
  }
  console.log(`  transportistas: ${TRANSPORTISTAS.length} de demostración`);
}

/* ──────────────────────────── Cuentas de demo ──────────────────────────── */

/** name@example.com → name+gt-<tag>@example.com (lands in the same inbox). */
function alias(base: string, tag: string) {
  const [local, dominio] = base.split("@");
  return `${local.split("+")[0]}+gt-${tag}@${dominio}`;
}

async function crearCuenta(
  email: string,
  datos: { app_metadata?: object; user_metadata?: object },
  etiqueta: string,
): Promise<string | null> {
  const password = `Gt-${randomBytes(9).toString("base64url")}`;
  const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true, ...datos });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) {
      console.log(`  ${etiqueta}: ya existe (${email})`);
      return null;
    }
    throw error;
  }
  appendFileSync(need("DEMO_ACCOUNTS_FILE"), `${etiqueta}\t${email}\t${password}\n`, { mode: 0o600 });
  console.log(`  ${etiqueta}: creada (${email}); contraseña en ${need("DEMO_ACCOUNTS_FILE")}`);
  return data.user.id;
}

async function sembrarCuentas(base: string) {
  await crearCuenta(
    alias(base, "trafico"),
    { app_metadata: { rol: "EMPLEADO", nombre: "Pedro Carrasco", puesto: "Jefe de tráfico" } },
    "Empleado demo (Tráfico)",
  );
  await crearCuenta(
    alias(base, "administracion"),
    { app_metadata: { rol: "EMPLEADO", nombre: "Elena González", puesto: "Administración" } },
    "Empleado demo (Administración)",
  );
  const id = await crearCuenta(
    alias(base, "cliente"),
    {
      user_metadata: {
        nombre_usuario: "aruiz",
        nombre: "Aceites Vega del Sur, S.L.",
        persona_contacto: "Antonio Ruiz Domínguez",
        telefono: "600123456",
        domicilio_oficinas: "Pol. Ind. La Isla, calle Río Viejo 12, 41703 Dos Hermanas (Sevilla)",
        domicilio_cargas: "Pol. Ind. La Isla, Dos Hermanas (Sevilla)",
        forma_pago: "Transferencia a 30 días",
      },
    },
    "Cliente demo",
  );
  if (id) await db.update(schema.clientes).set({ cif: "B41234567" }).where(eq(schema.clientes.usuarioId, id));
}

/* ───────────────────────────── Portes de demo ───────────────────────────── */

type Estado = "PENDIENTE" | "EN_PROGRESO" | "INCIDENTADO" | "COMPLETADO";
type PorteDemo = {
  cliente: string;
  tipo: "CARGA_COMPLETA" | "GRUPAJE" | "CARGA_PARCIAL";
  origen: string;
  destino: string;
  mercancia: string;
  /** Days from today and hour (Spanish time) of pick-up and delivery. */
  recogida: [number, number];
  entrega?: [number, number];
  chofer?: string;
  transportista?: number;
  observaciones?: string;
  /** `horasTrasSolicitud`, or `en` = [day from today, hour] for events tied to the pick-up. */
  historial: { estado: Estado; comentario: string; horasTrasSolicitud?: number; en?: [number, number]; personal?: boolean }[];
  albaran?: boolean;
  encuesta?: { valoracion: number; comentario: string; personal?: boolean };
};

/** A day relative to today at a given hour in Madrid (good enough for demo data: UTC+1 in winter). */
const dia = (n: number, hora = 9) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  d.setUTCHours(hora - 1, 0, 0, 0);
  return d;
};

const PORTES: PorteDemo[] = [
  {
    cliente: "vega",
    tipo: "CARGA_COMPLETA",
    origen: "Dos Hermanas (Sevilla)",
    destino: "Mercamadrid, Madrid",
    mercancia: "Aceite envasado, 22 palés, unos 18.000 kg",
    recogida: [0, 8],
    entrega: [0, 13],
    chofer: "José Márquez",
    transportista: 0,
    observaciones: "Muelle 4. Preguntar por Lucía en el almacén. Llevar cinchas.",
    historial: [
      { estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web.", horasTrasSolicitud: 0 },
      { estado: "EN_PROGRESO", comentario: "Salida de Dos Hermanas.", en: [0, 8], personal: true },
      { estado: "INCIDENTADO", comentario: "Retraso por accidente en la A-4. Llegada estimada unas 2 horas más tarde.", en: [0, 10], personal: true },
    ],
  },
  {
    cliente: "vega",
    tipo: "GRUPAJE",
    origen: "Dos Hermanas (Sevilla)",
    destino: "Valencia",
    mercancia: "6 palés de aceite envasado",
    recogida: [3, 8],
    entrega: [4, 12],
    historial: [{ estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web.", horasTrasSolicitud: 0 }],
  },
  {
    cliente: "alcala",
    tipo: "CARGA_PARCIAL",
    origen: "Alcalá de Guadaíra (Sevilla)",
    destino: "Málaga",
    mercancia: "Muebles embalados, 8 palés, unos 3.200 kg",
    recogida: [2, 9],
    entrega: [3, 10],
    observaciones: "Descarga en tienda, calle estrecha.",
    historial: [{ estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web.", horasTrasSolicitud: 0 }],
  },
  {
    cliente: "triana",
    tipo: "GRUPAJE",
    origen: "Sevilla",
    destino: "Murcia",
    mercancia: "Azulejos en cajas, 10 palés",
    recogida: [4, 8],
    historial: [{ estado: "PENDIENTE", comentario: "Solicitud registrada por Tráfico.", horasTrasSolicitud: 0, personal: true }],
  },
  {
    cliente: "triana",
    tipo: "CARGA_COMPLETA",
    origen: "Sevilla",
    destino: "Valencia",
    mercancia: "Cerámica, 24 palés",
    recogida: [0, 6],
    entrega: [0, 17],
    chofer: "Rafael Gil",
    transportista: 2,
    historial: [
      { estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web.", horasTrasSolicitud: 0 },
      { estado: "EN_PROGRESO", comentario: "Salió a las 6:15.", en: [0, 6], personal: true },
    ],
  },
  {
    cliente: "genil",
    tipo: "CARGA_COMPLETA",
    origen: "Écija (Sevilla)",
    destino: "Zaragoza",
    mercancia: "Fruta refrigerada, 26 palés",
    recogida: [0, 5],
    entrega: [1, 9],
    chofer: "Manuel Ortega",
    transportista: 0,
    historial: [
      { estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web.", horasTrasSolicitud: 0 },
      { estado: "EN_PROGRESO", comentario: "Salió a las 5:30.", en: [0, 5], personal: true },
    ],
  },
  {
    cliente: "alcala",
    tipo: "CARGA_PARCIAL",
    origen: "Alcalá de Guadaíra (Sevilla)",
    destino: "Córdoba",
    mercancia: "Sofás embalados, 5 palés",
    recogida: [0, 7],
    entrega: [0, 12],
    chofer: "Rafael Gil",
    transportista: 2,
    historial: [
      { estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web.", horasTrasSolicitud: 0 },
      { estado: "EN_PROGRESO", comentario: "Carga realizada. Entrega prevista a las 12:00.", en: [0, 7], personal: true },
    ],
  },
  {
    cliente: "vega",
    tipo: "CARGA_PARCIAL",
    origen: "Dos Hermanas (Sevilla)",
    destino: "Zaragoza",
    mercancia: "Aceite envasado, 9 palés",
    recogida: [-6, 8],
    entrega: [-5, 11],
    chofer: "Manuel Ortega",
    transportista: 0,
    historial: [
      { estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web.", horasTrasSolicitud: 0 },
      { estado: "EN_PROGRESO", comentario: "Porte aceptado. Recogida el día previsto por la mañana.", horasTrasSolicitud: 4, personal: true },
      { estado: "COMPLETADO", comentario: "Entregado en Zaragoza. El albarán firmado ya está en tu área de cliente.", horasTrasSolicitud: 120, personal: true },
    ],
    albaran: true,
  },
  {
    cliente: "vega",
    tipo: "CARGA_COMPLETA",
    origen: "Dos Hermanas (Sevilla)",
    destino: "Barcelona",
    mercancia: "Aceite envasado, 24 palés",
    recogida: [-20, 7],
    entrega: [-19, 10],
    chofer: "José Márquez",
    transportista: 0,
    historial: [
      { estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web.", horasTrasSolicitud: 0 },
      { estado: "EN_PROGRESO", comentario: "Porte aceptado.", horasTrasSolicitud: 3, personal: true },
      { estado: "COMPLETADO", comentario: "Mercancía entregada sin incidencias.", horasTrasSolicitud: 100, personal: true },
    ],
    albaran: true,
    encuesta: { valoracion: 4, comentario: "Todo correcto. Nos gustaría poder ver antes la orden de carga." },
  },
  {
    cliente: "triana",
    tipo: "CARGA_COMPLETA",
    origen: "Sevilla",
    destino: "Bilbao",
    mercancia: "Cerámica, 22 palés",
    recogida: [-12, 7],
    entrega: [-11, 15],
    chofer: "Rafael Gil",
    transportista: 2,
    historial: [
      { estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web.", horasTrasSolicitud: 0 },
      { estado: "EN_PROGRESO", comentario: "Porte aceptado.", horasTrasSolicitud: 5, personal: true },
      { estado: "COMPLETADO", comentario: "Entregado.", horasTrasSolicitud: 80, personal: true },
    ],
    albaran: true,
    encuesta: { valoracion: 5, comentario: "Muy puntuales en la recogida y nos avisaron en todo momento." },
  },
  {
    cliente: "genil",
    tipo: "GRUPAJE",
    origen: "Écija (Sevilla)",
    destino: "Madrid",
    mercancia: "Fruta, 4 palés",
    recogida: [-14, 6],
    entrega: [-13, 18],
    chofer: "Manuel Ortega",
    transportista: 1,
    historial: [
      { estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web.", horasTrasSolicitud: 0 },
      { estado: "EN_PROGRESO", comentario: "Porte aceptado.", horasTrasSolicitud: 6, personal: true },
      { estado: "INCIDENTADO", comentario: "Avería del camión en Despeñaperros. Enviamos un camión de sustitución.", horasTrasSolicitud: 30, personal: true },
      { estado: "EN_PROGRESO", comentario: "Camión de sustitución en ruta. Llegada medio día más tarde.", horasTrasSolicitud: 33, personal: true },
      { estado: "COMPLETADO", comentario: "Entregado con medio día de retraso.", horasTrasSolicitud: 48, personal: true },
    ],
    encuesta: { valoracion: 3, comentario: "Bien, aunque la entrega se retrasó medio día." },
  },
  {
    cliente: "alcala",
    tipo: "CARGA_PARCIAL",
    origen: "Alcalá de Guadaíra (Sevilla)",
    destino: "Granada",
    mercancia: "Muebles, 6 palés",
    recogida: [-16, 8],
    entrega: [-16, 14],
    chofer: "José Márquez",
    transportista: 0,
    historial: [
      { estado: "PENDIENTE", comentario: "Solicitud registrada por Tráfico.", horasTrasSolicitud: 0, personal: true },
      { estado: "EN_PROGRESO", comentario: "Porte aceptado.", horasTrasSolicitud: 2, personal: true },
      { estado: "COMPLETADO", comentario: "Entregado.", horasTrasSolicitud: 30, personal: true },
    ],
    encuesta: { valoracion: 5, comentario: "El chófer fue muy amable. Repetiremos.", personal: true },
  },
];

async function sembrarPortes(base: string) {
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(schema.portes);
  if (total > 0) {
    console.log(`  portes: ya hay ${total}, no se añaden de demostración`);
    return;
  }
  const [vega] = await db
    .select({ id: schema.clientes.id })
    .from(schema.clientes)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.clientes.usuarioId))
    .where(eq(schema.usuarios.nombreUsuario, "aruiz"))
    .limit(1);
  const [empleado] = await db.select({ id: schema.empleados.usuarioId }).from(schema.empleados).limit(1);
  const transportistas = await db.select({ id: schema.transportistas.id, cif: schema.transportistas.cif }).from(schema.transportistas);
  const transportista = (i?: number) => (i === undefined ? null : (transportistas.find((t) => t.cif === TRANSPORTISTAS[i].cif)?.id ?? null));
  if (!vega) {
    console.log("  portes: falta la cuenta de cliente demo, no se añaden");
    return;
  }

  await db.transaction(async (tx) => {
    // Clients without an account (requests by web form or phone).
    const sinCuenta = async (nombre: string, personaContacto: string, telefono: string, tag: string) => {
      const [c] = await tx
        .insert(schema.clientes)
        .values({ nombre, personaContacto, telefono, email: alias(base, tag) })
        .returning({ id: schema.clientes.id });
      return c.id;
    };
    const clientes: Record<string, number> = {
      vega: vega.id,
      alcala: await sinCuenta("Muebles Alcalá, S.L.", "Lucía Benítez", "611222333", "muebles-alcala"),
      triana: await sinCuenta("Cerámicas Triana, S.A.", "Carmen Ríos", "954000111", "ceramicas-triana"),
      genil: await sinCuenta("Frutas del Genil, S.Coop.", "Juan Osuna", "955000222", "frutas-genil"),
    };

    for (const p of PORTES) {
      // Requested two days before pick-up, but never in the future.
      const solicitado = new Date(Math.min(dia(p.recogida[0] - 2, 9).getTime() - 3 * 3600e3, Date.now() - (PORTES.length - PORTES.indexOf(p)) * 3600e3));
      const [porte] = await tx.insert(schema.portes).values({ creadoEn: solicitado }).returning({ id: schema.portes.id });
      const clienteId = clientes[p.cliente];
      const [orden] = await tx
        .insert(schema.ordenesCarga)
        .values({
          porteId: porte.id,
          clienteId,
          transportistaId: transportista(p.transportista),
          tipoServicio: p.tipo,
          origen: p.origen,
          destino: p.destino,
          fechaTransporte: dia(...p.recogida),
          fechaEntrega: p.entrega ? dia(...p.entrega) : null,
          mercancia: p.mercancia,
          observaciones: p.observaciones ?? null,
          chofer: p.chofer ?? null,
          creadoEn: solicitado,
        })
        .returning({ id: schema.ordenesCarga.id });
      let anterior = solicitado.getTime();
      for (const h of p.historial) {
        // Never in the future, and always after the previous event (REST-001 order).
        const deseada = h.en ? dia(...h.en).getTime() : solicitado.getTime() + (h.horasTrasSolicitud ?? 0) * 3600e3;
        anterior = Math.max(anterior + 60e3, Math.min(deseada, Date.now() - 5 * 60e3));
        await tx.insert(schema.cambiosEstado).values({
          porteId: porte.id,
          estado: h.estado,
          comentario: h.comentario,
          fecha: new Date(anterior),
          autorId: h.personal ? (empleado?.id ?? null) : null,
        });
      }
      if (p.albaran && p.entrega) {
        await tx.insert(schema.albaranes).values({
          porteId: porte.id,
          clienteId,
          ordenCargaId: orden.id,
          fecha: dia(...p.entrega),
          mercancia: p.mercancia,
          destinatario: p.destino,
          participantes: [p.transportista !== undefined ? TRANSPORTISTAS[p.transportista].nombre : null, p.destino].filter(Boolean).join(" · "),
          registradoPor: empleado?.id ?? null,
        });
      }
      if (p.encuesta && p.entrega) {
        await tx.insert(schema.encuestas).values({
          porteId: porte.id,
          clienteId,
          fecha: dia(p.entrega[0] + 1, 10),
          valoracion: p.encuesta.valoracion,
          comentario: p.encuesta.comentario,
          registradaPor: p.encuesta.personal ? (empleado?.id ?? null) : null,
        });
      }
    }
  });
  console.log(`  portes: ${PORTES.length} de demostración (todos los estados, albaranes y encuestas)`);
}

/* ──────────────────────────────────────────────────────────────────────── */

const base = need("DEMO_EMAIL_BASE");
try {
  await sembrarContenidos();
  await sembrarTransportistas(base);
  await sembrarCuentas(base);
  await sembrarPortes(base);
} finally {
  await client.end();
}
