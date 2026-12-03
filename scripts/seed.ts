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

const CONTENIDOS: Record<string, unknown> = {
  empresa: {
    nombre: "Grupo Gametrans",
    razonSocial: "Grupo Gametrans, S.L.",
    lema: "Operador logístico · Sevilla",
    aniosExperiencia: 35,
  },
  contacto: {
    direccion: "Av. Averroes nº 8, Edificio Acrópolis, 1ª planta, Mód. 106 · 41020 Sevilla",
    telefonos: ["954 999 138", "674 270 226"],
    whatsapp: "674 270 301",
    email: "administration@grupogametrans.com",
    mapa: { consulta: "Avenida de Averroes 8, 41020 Sevilla", lat: null, lon: null },
  },
  inicio: {
    etiqueta: "Operador logístico en Sevilla desde hace más de 35 años",
    titular: "Transporte de mercancías por carretera en toda España",
    subtitulo:
      "Organizamos cargas completas, grupajes y cargas parciales para fábricas y empresas. Pide tu porte en la web en unos minutos o llámanos y lo apuntamos nosotros.",
    ventajas: ["Sin necesidad de registrarte", "Confirmación por correo", "Avisos del estado del porte"],
    pasos: [
      { titulo: "Envías la solicitud", texto: "Desde la web o por teléfono. El formulario te avisa si falta algún dato antes de enviarlo." },
      { titulo: "Te confirmamos la recepción", texto: "Recibes un correo con el número de tu solicitud en cuanto llega." },
      { titulo: "Tráfico la revisa", texto: "Te aceptamos el porte o, si hace falta, te proponemos otra fecha o condiciones." },
      { titulo: "Sigues el porte", texto: "Te avisamos por correo de cada cambio de estado. Al final, una encuesta corta." },
    ],
  },
  servicios: [
    {
      tipo: "CARGA_COMPLETA",
      titulo: "Carga completa",
      texto: "Un camión entero para tu mercancía. Sale de tu almacén y va directo al destino, sin paradas para otros clientes.",
    },
    {
      tipo: "GRUPAJE",
      titulo: "Grupaje",
      texto: "Si envías poca cantidad, tu mercancía viaja junto a la de otros clientes y pagas solo por el espacio que ocupas.",
    },
    {
      tipo: "CARGA_PARCIAL",
      titulo: "Carga parcial",
      texto: "Para envíos que ocupan una parte del camión. Combinamos rutas para que llegue a tiempo y a buen precio.",
    },
  ],
  quienes_somos: {
    parrafos: [
      "Grupo Gametrans es un operador logístico de ámbito nacional con sede en Sevilla y más de 35 años de experiencia en el transporte de mercancías por carretera.",
      "Coordinamos a nuestros clientes —fábricas y empresas— con una red de transportistas de confianza para que cada carga llegue a su destino.",
      "Nuestras prioridades son la agilidad, la velocidad y la seguridad en la entrega.",
    ],
    valores: ["Agilidad", "Velocidad", "Seguridad en la entrega"],
    departamentos: [
      { nombre: "Gerencia", texto: "Dirección de la empresa y relación con los clientes." },
      { nombre: "Tráfico", texto: "Planificación de los portes y coordinación con los transportistas." },
      { nombre: "Administración", texto: "Documentación, albaranes y atención al cliente." },
      { nombre: "Contabilidad", texto: "Facturación y cobros." },
    ],
  },
  legal: {
    aviso: "Texto pendiente de redactar y validar por Grupo Gametrans (titular Grupo Gametrans, S.L.).",
    privacidad: "Texto pendiente de redactar y validar por Grupo Gametrans (RGPD y LOPDGDD).",
    cookies:
      "Este sitio solo usa cookies técnicas necesarias para iniciar sesión. Texto definitivo pendiente de validar por Grupo Gametrans (LSSI-CE).",
  },
};

async function sembrarContenidos() {
  for (const [clave, valor] of Object.entries(CONTENIDOS)) {
    await db.insert(schema.contenidos).values({ clave, valor }).onConflictDoNothing();
  }
  console.log(`  contenidos: ${Object.keys(CONTENIDOS).length} claves (sin sobrescribir cambios)`);
}

/* ─────────────────────────── Transportistas demo ─────────────────────────── */

const TRANSPORTISTAS = [
  { nombre: "Transportes Demo Guadalquivir, S.L.", cif: "B00000001", telefono: "+34 600 000 001", domicilio: "Polígono Demo, 1 · Sevilla" },
  { nombre: "Logística Demo Levante, S.L.", cif: "B00000002", telefono: "+34 600 000 002", domicilio: "Calle Ejemplo, 2 · Valencia" },
  { nombre: "Autónomo Demo (J. Pérez)", cif: "00000003X", telefono: "+34 600 000 003", domicilio: "Calle Prueba, 3 · Córdoba" },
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
    { app_metadata: { rol: "EMPLEADO", nombre: "Tráfico (demo)", puesto: "Jefe de tráfico" } },
    "Empleado demo",
  );
  await crearCuenta(
    alias(base, "cliente"),
    {
      user_metadata: {
        nombre_usuario: "cliente-demo",
        nombre: "Cliente Demo, S.L.",
        persona_contacto: "Ana Demo",
        telefono: "+34600000010",
        domicilio_oficinas: "Calle Oficinas Demo, 10 · Sevilla",
        domicilio_cargas: "Nave Demo 4, Polígono La Isla · Dos Hermanas",
        forma_pago: "Transferencia a 30 días",
      },
    },
    "Cliente demo",
  );
}

/* ───────────────────────────── Portes de demo ───────────────────────────── */

async function sembrarPortes() {
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(schema.portes);
  if (total > 0) {
    console.log(`  portes: ya hay ${total}, no se añaden de demostración`);
    return;
  }
  const [cliente] = await db
    .select({ id: schema.clientes.id })
    .from(schema.clientes)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.clientes.usuarioId))
    .where(eq(schema.usuarios.nombreUsuario, "cliente-demo"))
    .limit(1);
  const [transportista] = await db.select({ id: schema.transportistas.id }).from(schema.transportistas).limit(1);
  if (!cliente) return;

  const dias = (n: number) => new Date(Date.now() + n * 86_400_000);
  const demo: {
    tipo: "CARGA_COMPLETA" | "GRUPAJE" | "CARGA_PARCIAL";
    origen: string;
    destino: string;
    fecha: Date;
    historial: { estado: "PENDIENTE" | "EN_PROGRESO" | "INCIDENTADO" | "COMPLETADO"; comentario: string }[];
  }[] = [
    {
      tipo: "CARGA_COMPLETA",
      origen: "Dos Hermanas (Sevilla)",
      destino: "Madrid",
      fecha: dias(-12),
      historial: [
        { estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web." },
        { estado: "EN_PROGRESO", comentario: "Porte aceptado. Carga prevista a primera hora." },
        { estado: "COMPLETADO", comentario: "Mercancía entregada sin incidencias." },
      ],
    },
    {
      tipo: "GRUPAJE",
      origen: "Sevilla",
      destino: "Valencia",
      fecha: dias(-2),
      historial: [
        { estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web." },
        { estado: "EN_PROGRESO", comentario: "Porte aceptado." },
        { estado: "INCIDENTADO", comentario: "Retraso por avería del camión en Despeñaperros. Nueva hora estimada: mañana a las 10:00." },
      ],
    },
    {
      tipo: "CARGA_PARCIAL",
      origen: "Alcalá de Guadaíra (Sevilla)",
      destino: "Córdoba",
      fecha: dias(1),
      historial: [
        { estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web." },
        { estado: "EN_PROGRESO", comentario: "Porte aceptado. El camión sale mañana." },
      ],
    },
    {
      tipo: "CARGA_COMPLETA",
      origen: "Dos Hermanas (Sevilla)",
      destino: "Málaga",
      fecha: dias(5),
      historial: [{ estado: "PENDIENTE", comentario: "Solicitud recibida a través de la web." }],
    },
  ];

  await db.transaction(async (tx) => {
    for (const p of demo) {
      const [porte] = await tx.insert(schema.portes).values({}).returning({ id: schema.portes.id });
      await tx.insert(schema.ordenesCarga).values({
        porteId: porte.id,
        clienteId: cliente.id,
        transportistaId: p.historial.length > 1 ? transportista?.id : null,
        tipoServicio: p.tipo,
        origen: p.origen,
        destino: p.destino,
        fechaTransporte: p.fecha,
        mercancia: "Palés de producto envasado (demo)",
      });
      for (const h of p.historial) {
        await tx.insert(schema.cambiosEstado).values({ porteId: porte.id, ...h });
      }
    }
  });
  console.log(`  portes: ${demo.length} de demostración (con historial de estados)`);
}

/* ──────────────────────────────────────────────────────────────────────── */

const base = need("DEMO_EMAIL_BASE");
try {
  await sembrarContenidos();
  await sembrarTransportistas(base);
  await sembrarCuentas(base);
  await sembrarPortes();
} finally {
  await client.end();
}
