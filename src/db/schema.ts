/**
 * Modelo de datos del Sistema Gametrans.
 *
 * Traduce el modelo de clases del DAS (ENT-001…ENT-009, ENUM-001/002,
 * ASO-001…ASO-009, REST-001…REST-004) a tablas de PostgreSQL.
 * Las reglas que no se expresan con columnas (RLS, triggers, cron) están en
 * la migración SQL personalizada `drizzle/0001_*.sql`.
 */
import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";

const timestamps = {
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/* ───────────────────────────── Enumerados ───────────────────────────── */

export const rolUsuario = pgEnum("rol_usuario", ["CLIENTE", "EMPLEADO"]);

/** ENUM-001 TipoServicio */
export const tipoServicio = pgEnum("tipo_servicio", [
  "CARGA_COMPLETA",
  "GRUPAJE",
  "CARGA_PARCIAL",
]);

/** ENUM-002 EstadoPorte (+ CANCELADO, REGN-002) */
export const estadoPorte = pgEnum("estado_porte", [
  "PENDIENTE",
  "EN_PROGRESO",
  "INCIDENTADO",
  "COMPLETADO",
  "CANCELADO",
]);

export const tipoNotificacion = pgEnum("tipo_notificacion", [
  "RECEPCION_CLIENTE", // CU-023
  "AVISO_TRAFICO", // CU-023, RQG-021
  "CAMBIO_ESTADO", // CU-025 (incluye encuesta si COMPLETADO)
  "INCIDENCIA", // CU-028
  "CANCELACION", // CU-026
  "ORDEN_CARGA_TRANSPORTISTA", // RQF-009
]);

export const estadoNotificacion = pgEnum("estado_notificacion", [
  "PENDIENTE",
  "ENVIADA",
  "FALLIDA",
]);

/* ─────────────────────────── Usuarios (ENT-001) ─────────────────────────── */

/** ENT-001 Usuario — la identidad y la contraseña las gestiona Supabase Auth. */
export const usuarios = pgTable(
  "usuarios",
  {
    id: uuid("id")
      .primaryKey()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    nombreUsuario: text("nombre_usuario").notNull(),
    email: text("email").notNull(),
    rol: rolUsuario("rol").notNull().default("CLIENTE"),
    ...timestamps,
  },
  (t) => [uniqueIndex("usuarios_nombre_usuario_key").on(sql`lower(${t.nombreUsuario})`)],
);

/**
 * ENT-002 Cliente. `usuarioId` es nulo cuando la solicitud llegó sin cuenta
 * (W4): el cliente existe para la orden de carga aunque no tenga usuario.
 */
export const clientes = pgTable(
  "clientes",
  {
    id: serial("id").primaryKey(),
    usuarioId: uuid("usuario_id")
      .unique()
      .references(() => usuarios.id, { onDelete: "set null" }),
    nombre: text("nombre").notNull(), // nombre o razón social
    personaContacto: text("persona_contacto"),
    telefono: text("telefono").notNull(),
    email: text("email").notNull(),
    domicilioOficinas: text("domicilio_oficinas"),
    domicilioCargas: text("domicilio_cargas"),
    formaPago: text("forma_pago"),
    cif: text("cif"),
    /** C8 «Avisos»: email on each state change, SMS when on the way, survey when completed. */
    avisoCorreo: boolean("aviso_correo").notNull().default(true),
    avisoSms: boolean("aviso_sms").notNull().default(false),
    avisoEncuesta: boolean("aviso_encuesta").notNull().default(true),
    ...timestamps,
  },
  (t) => [index("clientes_email_idx").on(sql`lower(${t.email})`)],
);

/** ENT-003 Empleado */
export const empleados = pgTable("empleados", {
  usuarioId: uuid("usuario_id")
    .primaryKey()
    .references(() => usuarios.id, { onDelete: "cascade" }),
  nombre: text("nombre").notNull(),
  puesto: text("puesto"),
  ...timestamps,
});

/** ENT-006 Transportista */
export const transportistas = pgTable("transportistas", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  cif: text("cif").notNull().unique(),
  telefono: text("telefono"),
  email: text("email").notNull(),
  domicilio: text("domicilio"),
  ...timestamps,
});

/* ───────────────────────────── Portes (ENT-004) ───────────────────────────── */

/**
 * ENT-004 Porte. `estadoActual` es una copia del último cambio de estado
 * (REST-001) que mantiene un trigger, para poder filtrar sin subconsultas.
 */
export const portes = pgTable(
  "portes",
  {
    id: serial("id").primaryKey(), // «identificador» del DAS; se muestra como GT-AAAA-NNNN
    estadoActual: estadoPorte("estado_actual").notNull().default("PENDIENTE"),
    tuvoIncidencia: boolean("tuvo_incidencia").notNull().default(false), // RQF-003
    eliminadoEn: timestamp("eliminado_en", { withTimezone: true }), // CU-006 (borrado lógico)
    motivoEliminacion: text("motivo_eliminacion"),
    ...timestamps,
  },
  (t) => [
    index("portes_estado_idx").on(t.estadoActual),
    index("portes_creado_idx").on(t.creadoEn),
  ],
);

/** ENT-008 CambioEstado (composición «registra», ASO-008; «realiza», ASO-009) */
export const cambiosEstado = pgTable(
  "cambios_estado",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    porteId: integer("porte_id")
      .notNull()
      .references(() => portes.id, { onDelete: "cascade" }),
    fecha: timestamp("fecha", { withTimezone: true }).notNull().defaultNow(),
    estado: estadoPorte("estado").notNull(),
    comentario: text("comentario"),
    autorId: uuid("autor_id").references(() => empleados.usuarioId, { onDelete: "set null" }),
  },
  (t) => [index("cambios_estado_porte_idx").on(t.porteId, t.fecha)],
);

/**
 * ENT-005 OrdenDeCarga («solicita» ASO-001, «se_asigna_a» ASO-002,
 * «corresponde_a» ASO-003). El transportista y los precios los completa
 * Tráfico después de la solicitud, por eso pueden ser nulos al principio.
 */
export const ordenesCarga = pgTable(
  "ordenes_carga",
  {
    id: serial("id").primaryKey(), // se muestra como OC-AAAA-NNNN
    porteId: integer("porte_id")
      .notNull()
      .references(() => portes.id, { onDelete: "cascade" }),
    clienteId: integer("cliente_id")
      .notNull()
      .references(() => clientes.id, { onDelete: "restrict" }),
    transportistaId: integer("transportista_id").references(() => transportistas.id, {
      onDelete: "set null",
    }),
    tipoServicio: tipoServicio("tipo_servicio").notNull(),
    origen: text("origen").notNull(),
    destino: text("destino").notNull(),
    fechaTransporte: timestamp("fecha_transporte", { withTimezone: true }).notNull(), // recogida
    fechaEntrega: timestamp("fecha_entrega", { withTimezone: true }), // entrega prevista
    mercancia: text("mercancia"),
    /** G2 «Observaciones para el transportista», printed on the load order. */
    observaciones: text("observaciones"),
    chofer: text("chofer"),
    matriculaTractora: text("matricula_tractora"),
    matriculaRemolque: text("matricula_remolque"),
    precioTransportista: numeric("precio_transportista", { precision: 10, scale: 2 }),
    precioCliente: numeric("precio_cliente", { precision: 10, scale: 2 }),
    /** RQNF-023: campos nuevos exigidos por normativa sin esperar a una migración. */
    datosAdicionales: jsonb("datos_adicionales").notNull().default({}),
    pdfPath: text("pdf_path"),
    enviadaTransportistaEn: timestamp("enviada_transportista_en", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("ordenes_carga_porte_idx").on(t.porteId),
    index("ordenes_carga_cliente_idx").on(t.clienteId),
    index("ordenes_carga_transportista_idx").on(t.transportistaId),
  ],
);

/** ENT-007 Albarán («justifica», ASO-005): uno por cliente del porte. */
export const albaranes = pgTable(
  "albaranes",
  {
    id: serial("id").primaryKey(),
    porteId: integer("porte_id")
      .notNull()
      .references(() => portes.id, { onDelete: "cascade" }),
    clienteId: integer("cliente_id")
      .notNull()
      .references(() => clientes.id, { onDelete: "restrict" }),
    ordenCargaId: integer("orden_carga_id").references(() => ordenesCarga.id, {
      onDelete: "set null",
    }),
    fecha: timestamp("fecha", { withTimezone: true }).notNull(),
    mercancia: text("mercancia").notNull(),
    destinatario: text("destinatario").notNull(),
    /** G7 «Participantes»: carrier, shipper and consignee as written on the paper note. */
    participantes: text("participantes"),
    datosAdicionales: jsonb("datos_adicionales").notNull().default({}),
    archivoPath: text("archivo_path"), // albarán escaneado en Storage
    registradoPor: uuid("registrado_por").references(() => empleados.usuarioId, {
      onDelete: "set null",
    }),
    ...timestamps,
  },
  (t) => [uniqueIndex("albaranes_porte_cliente_key").on(t.porteId, t.clienteId)],
);

/** ENT-009 EncuestaSatisfacción («valora» ASO-006, «responde» ASO-007) */
export const encuestas = pgTable(
  "encuestas",
  {
    id: serial("id").primaryKey(),
    porteId: integer("porte_id")
      .notNull()
      .references(() => portes.id, { onDelete: "cascade" }),
    clienteId: integer("cliente_id")
      .notNull()
      .references(() => clientes.id, { onDelete: "cascade" }),
    fecha: timestamp("fecha", { withTimezone: true }).notNull().defaultNow(),
    valoracion: smallint("valoracion").notNull(),
    comentario: text("comentario"),
    /** Set when staff write down an answer given by phone or in person (G4 «Anotadas por el personal»). */
    registradaPor: uuid("registrada_por").references(() => empleados.usuarioId, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("encuestas_porte_cliente_key").on(t.porteId, t.clienteId), // REST-004
    check("encuestas_valoracion_rango", sql`${t.valoracion} between 1 and 5`), // REST-002
  ],
);

/* ─────────────────────── Soporte de la capa de negocio ─────────────────────── */

/** Contenidos públicos editables sin programar (CU-015, RQNF-022). */
export const contenidos = pgTable("contenidos", {
  clave: text("clave").primaryKey(),
  valor: jsonb("valor").notNull(),
  actualizadoPor: uuid("actualizado_por").references(() => usuarios.id, { onDelete: "set null" }),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Bandeja de salida de correos (patrón outbox). Las filas se insertan en la
 * misma transacción que el cambio de negocio (RQF-007) y un fallo de envío
 * nunca revierte ese cambio (RQF-006, REGN-007). Un job de pg_cron reintenta.
 */
export const notificaciones = pgTable(
  "notificaciones",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    tipo: tipoNotificacion("tipo").notNull(),
    destinatario: text("destinatario").notNull(),
    asunto: text("asunto").notNull(),
    html: text("html").notNull(),
    texto: text("texto").notNull(),
    adjuntos: jsonb("adjuntos").$type<{ path: string; nombre: string }[]>().notNull().default([]),
    porteId: integer("porte_id").references(() => portes.id, { onDelete: "set null" }),
    estado: estadoNotificacion("estado").notNull().default("PENDIENTE"),
    intentos: integer("intentos").notNull().default(0),
    proximoIntentoEn: timestamp("proximo_intento_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
    ultimoError: text("ultimo_error"),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    enviadoEn: timestamp("enviado_en", { withTimezone: true }),
  },
  (t) => [index("notificaciones_cola_idx").on(t.estado, t.proximoIntentoEn)],
);

/** Exportaciones a Meribia (CU-005, RQNF-021), guardadas en el almacén de ficheros. */
export const exportacionesMeribia = pgTable("exportaciones_meribia", {
  id: serial("id").primaryKey(),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  creadoPor: uuid("creado_por").references(() => empleados.usuarioId, { onDelete: "set null" }),
  filtro: jsonb("filtro").notNull().default({}),
  numPortes: integer("num_portes").notNull(),
  archivoPath: text("archivo_path").notNull(),
});
