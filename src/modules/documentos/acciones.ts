"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { esDuplicado } from "@/db/errores";
import { appUrl } from "@/lib/env";
import { fechaDeMadrid } from "@/lib/formato";
import { erroresDe, texto, valoresDe, type EstadoFormulario } from "@/lib/formularios";
import { supabaseAdmin } from "@/lib/supabase/server";
import { encolar, procesarNotificaciones } from "@/modules/notificaciones/outbox";
import { ordenCargaTransportista, recepcionCliente } from "@/modules/notificaciones/plantillas";
import { codigoPorte } from "@/modules/portes/codigos";
import { exigirEmpleado } from "@/modules/usuarios/sesion";
import { telefonoSchema } from "@/modules/usuarios/validacion";
import { datosPdfOrden, ordenCompleta } from "./consultas";
import { pdfOrdenCarga } from "./pdf";

/* ───────────────────────────────── Validación ───────────────────────────────── */

const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((s) => (s === "" ? null : s));

/** "950,00 €", "1.234,5" or "950.5" → "950.50"; empty → null. */
const precio = z
  .string()
  .trim()
  .transform((s) => s.replace(/[€\s]/g, ""))
  .transform((s) => (s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s))
  .refine((s) => s === "" || (/^\d{1,8}(\.\d{1,2})?$/.test(s) && Number(s) >= 0), "Introduce un importe válido, por ejemplo 950,00")
  .transform((s) => (s === "" ? null : Number(s).toFixed(2)));

const matricula = opcional(20).transform((s) => s?.toUpperCase().replace(/\s+/g, "") ?? null);

/** Dates are typed in Spanish local time (RQNF-013). */
const fechaSchema = z.string().transform((s, ctx) => {
  const d = fechaDeMadrid(s);
  if (!d) {
    ctx.addIssue({ code: "custom", message: "Indica una fecha válida" });
    return z.NEVER;
  }
  return d;
});
const fechaOpcional = z.string().transform((s, ctx) => {
  if (s.trim() === "") return null;
  const d = fechaDeMadrid(s);
  if (!d) {
    ctx.addIssue({ code: "custom", message: "Indica una fecha válida" });
    return z.NEVER;
  }
  return d;
});

/** RQNF-023: extra fields required by new regulations, one "Campo: valor" per line. */
function leerDatosAdicionales(textoLibre: string): Record<string, string> {
  const r: Record<string, string> = {};
  for (const linea of textoLibre.split("\n")) {
    const i = linea.indexOf(":");
    if (i > 0) {
      const clave = linea.slice(0, i).trim().slice(0, 80);
      const valor = linea.slice(i + 1).trim().slice(0, 500);
      if (clave && valor) r[clave] = valor;
    }
  }
  return r;
}

/** RQI-003 */
const ordenSchema = z.object({
  transportistaId: z
    .string()
    .transform((s) => (s === "" ? null : Number(s)))
    .pipe(z.number().int().positive().nullable()),
  tipoServicio: z.enum(["CARGA_COMPLETA", "GRUPAJE", "CARGA_PARCIAL"], "Elige un tipo de servicio"),
  fechaTransporte: fechaSchema,
  fechaEntrega: fechaOpcional,
  origen: z.string().trim().min(2, "Indica el origen de carga").max(300),
  destino: z.string().trim().min(2, "Indica el destino de carga").max(300),
  mercancia: opcional(1000),
  observaciones: opcional(1000),
  chofer: opcional(120),
  matriculaTractora: matricula,
  matriculaRemolque: matricula,
  precioCliente: precio,
  precioTransportista: precio,
});

const leerOrden = (f: FormData) =>
  ordenSchema.safeParse({
    transportistaId: texto(f, "transportistaId"),
    tipoServicio: f.get("tipoServicio") ?? undefined,
    fechaTransporte: texto(f, "fechaTransporte"),
    fechaEntrega: texto(f, "fechaEntrega"),
    origen: texto(f, "origen"),
    destino: texto(f, "destino"),
    mercancia: texto(f, "mercancia"),
    observaciones: texto(f, "observaciones"),
    chofer: texto(f, "chofer"),
    matriculaTractora: texto(f, "matriculaTractora"),
    matriculaRemolque: texto(f, "matriculaRemolque"),
    precioCliente: texto(f, "precioCliente"),
    precioTransportista: texto(f, "precioTransportista"),
  });

/* ───────────────────────── Nueva solicitud interna (CU-016) ───────────────────────── */

const nuevoClienteSchema = z.object({
  nombre: z.string().trim().min(2, "Indica el nombre o razón social").max(200),
  personaContacto: opcional(200),
  telefono: telefonoSchema,
  email: z.email("Introduce un correo electrónico válido").trim().max(200),
});

/**
 * G1 «Nueva solicitud» → G2: Tráfico writes down a request received by phone,
 * email or WhatsApp. Generating the load order creates the porte (RQG-017),
 * PENDIENTE (RQF-001), and the client gets the usual acknowledgment (CU-023).
 */
export async function crearOrdenInterna(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const empleado = await exigirEmpleado();
  const valores = valoresDe(formData);
  const orden = leerOrden(formData);
  const clienteExistente = Number(texto(formData, "clienteId")) || null;
  const nuevo = clienteExistente
    ? null
    : nuevoClienteSchema.safeParse({
        nombre: texto(formData, "cliente.nombre"),
        personaContacto: texto(formData, "cliente.personaContacto"),
        telefono: texto(formData, "cliente.telefono"),
        email: texto(formData, "cliente.email"),
      });
  const errores = {
    ...(orden.success ? {} : erroresDe(orden.error)),
    ...(nuevo && !nuevo.success ? Object.fromEntries(Object.entries(erroresDe(nuevo.error)).map(([k, v]) => [`cliente.${k}`, v])) : {}),
  };
  if (!orden.success || (nuevo && !nuevo.success)) {
    return { error: "Revisa los campos marcados.", errores, valores };
  }

  const { ordenId, idsCorreo } = await db().transaction(async (tx) => {
    let clienteId = clienteExistente;
    if (!clienteId && nuevo?.success) {
      const [c] = await tx.insert(schema.clientes).values(nuevo.data).returning({ id: schema.clientes.id });
      clienteId = c.id;
    }
    const [cliente] = await tx.select().from(schema.clientes).where(eq(schema.clientes.id, clienteId!)).limit(1);
    if (!cliente) throw new Error("Cliente no encontrado");

    const [porte] = await tx.insert(schema.portes).values({}).returning();
    await tx.insert(schema.cambiosEstado).values({
      porteId: porte.id,
      estado: "PENDIENTE",
      comentario: "Solicitud registrada por Tráfico.",
      autorId: empleado.id,
    });
    const d = orden.data;
    const [o] = await tx
      .insert(schema.ordenesCarga)
      .values({
        porteId: porte.id,
        clienteId: cliente.id,
        ...d,
        datosAdicionales: leerDatosAdicionales(texto(formData, "datosAdicionales")),
      })
      .returning({ id: schema.ordenesCarga.id });

    const codigo = codigoPorte(porte.id, porte.creadoEn);
    const acuse = recepcionCliente(
      { codigo, origen: d.origen, destino: d.destino, tipoServicio: d.tipoServicio, fechaTransporte: d.fechaTransporte },
      cliente.usuarioId ? `${appUrl()}/mis-portes/${porte.id}` : undefined,
    );
    const idsCorreo = await encolar(tx, [{ tipo: "RECEPCION_CLIENTE", destinatario: cliente.email, porteId: porte.id, ...acuse }]);
    return { ordenId: o.id, idsCorreo };
  });

  after(() => procesarNotificaciones({ ids: idsCorreo }).catch(() => undefined));
  redirect(`/gestion/ordenes/${ordenId}?creada=1`);
}

/* ───────────────────────────── Editar orden (CU-016, CU-008) ───────────────────────────── */

export async function guardarOrden(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  await exigirEmpleado();
  const ordenId = Number(texto(formData, "ordenId"));
  const valores = valoresDe(formData);
  const orden = leerOrden(formData);
  if (!orden.success) return { error: "No se han guardado los cambios. Revisa los campos marcados.", errores: erroresDe(orden.error), valores };

  const actualizadas = await db()
    .update(schema.ordenesCarga)
    .set({ ...orden.data, datosAdicionales: leerDatosAdicionales(texto(formData, "datosAdicionales")) })
    .where(eq(schema.ordenesCarga.id, ordenId))
    .returning({ id: schema.ordenesCarga.id });
  if (actualizadas.length === 0) return { error: "Esa orden de carga ya no existe." };
  refresh();
  return { ok: true, mensaje: "Orden de carga guardada." };
}

/* ───────────────────────── Enviar al transportista (RQF-009) ───────────────────────── */

export async function enviarOrdenTransportista(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  await exigirEmpleado();
  const o = await ordenCompleta(Number(texto(formData, "ordenId")));
  if (!o) return { error: "Esa orden de carga ya no existe." };
  if (!o.transportista) return { error: "Asigna un transportista y guarda la orden antes de enviarla." };

  const datos = datosPdfOrden(o);
  const pdf = await pdfOrdenCarga(datos);
  const ruta = `ordenes/${datos.codigoOrden}.pdf`;
  const { error } = await supabaseAdmin()
    .storage.from("documentos")
    .upload(ruta, pdf, { contentType: "application/pdf", upsert: true });
  if (error) {
    console.error("enviarOrdenTransportista: storage", error);
    return { error: "No se pudo guardar el PDF. Inténtalo de nuevo." };
  }

  const correo = ordenCargaTransportista(datos.codigoOrden, {
    codigo: datos.codigoPorte,
    origen: o.orden.origen,
    destino: o.orden.destino,
    tipoServicio: o.orden.tipoServicio,
    fechaTransporte: o.orden.fechaTransporte,
  });
  const ids = await db().transaction(async (tx) => {
    await tx
      .update(schema.ordenesCarga)
      .set({ pdfPath: ruta, enviadaTransportistaEn: new Date() })
      .where(eq(schema.ordenesCarga.id, o.orden.id));
    return encolar(tx, [
      {
        tipo: "ORDEN_CARGA_TRANSPORTISTA",
        destinatario: o.transportista!.email,
        porteId: o.porte.id,
        adjuntos: [{ path: ruta, nombre: `${datos.codigoOrden}.pdf` }],
        ...correo,
      },
    ]);
  });
  after(() => procesarNotificaciones({ ids }).catch(() => undefined));
  refresh();
  return { ok: true, mensaje: `Orden enviada a ${o.transportista.nombre} (${o.transportista.email}).` };
}

/* ───────────────────────────── Albaranes (CU-017) ───────────────────────────── */

const albaranSchema = z.object({
  fecha: fechaSchema,
  mercancia: z.string().trim().min(2, "Indica la mercancía").max(500),
  destinatario: z.string().trim().min(2, "Indica el destinatario").max(300),
  participantes: opcional(500),
});

const TIPOS_ARCHIVO: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

/** G2 «Albarán vinculado»: register the delivery note, linked to the porte and the client (RQF-005). */
export async function registrarAlbaran(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const empleado = await exigirEmpleado();
  const valores = valoresDe(formData);
  const o = await ordenCompleta(Number(texto(formData, "ordenId")));
  if (!o) return { errores: { ordenId: "Elige la orden de carga del albarán" }, valores };

  // G7: what the form leaves empty is taken from the load order.
  const datos = albaranSchema.safeParse({
    fecha: texto(formData, "albaran.fecha"),
    mercancia: texto(formData, "albaran.mercancia").trim() || o.orden.mercancia || "",
    destinatario: texto(formData, "albaran.destinatario").trim() || o.orden.destino,
    participantes: texto(formData, "albaran.participantes"),
  });
  if (!datos.success) {
    return {
      errores: Object.fromEntries(Object.entries(erroresDe(datos.error)).map(([k, v]) => [`albaran.${k}`, v])),
      valores,
    };
  }

  let archivoPath = o.albaran?.archivoPath ?? null;
  const archivo = formData.get("albaran.archivo");
  if (archivo instanceof File && archivo.size > 0) {
    const ext = TIPOS_ARCHIVO[archivo.type];
    if (!ext) return { errores: { "albaran.archivo": "Sube un PDF, JPG o PNG" }, valores };
    if (archivo.size > 10 * 1024 * 1024) return { errores: { "albaran.archivo": "El archivo no puede superar 10 MB" }, valores };
    archivoPath = `albaranes/porte-${o.porte.id}-cliente-${o.cliente.id}.${ext}`;
    const { error } = await supabaseAdmin()
      .storage.from("documentos")
      .upload(archivoPath, archivo, { contentType: archivo.type, upsert: true });
    if (error) {
      console.error("registrarAlbaran: storage", error);
      return { error: "No se pudo subir el albarán escaneado. Inténtalo de nuevo.", valores };
    }
  }

  const valoresAlbaran = { ...datos.data, archivoPath, ordenCargaId: o.orden.id, registradoPor: empleado.id };
  await db()
    .insert(schema.albaranes)
    .values({ porteId: o.porte.id, clienteId: o.cliente.id, ...valoresAlbaran })
    .onConflictDoUpdate({ target: [schema.albaranes.porteId, schema.albaranes.clienteId], set: valoresAlbaran });
  refresh();
  return { ok: true, mensaje: o.albaran ? "Albarán actualizado." : "Albarán registrado y vinculado al cliente." };
}

/* ───────────────────────────── Transportistas (RQI-002) ───────────────────────────── */

const transportistaSchema = z.object({
  nombre: z.string().trim().min(2, "Indica el nombre o razón social").max(200),
  cif: z
    .string()
    .trim()
    .toUpperCase()
    .transform((s) => s.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^[A-Z0-9]{8,10}$/, "Introduce un CIF/NIF válido, por ejemplo B41222333")),
  telefono: z
    .string()
    .trim()
    .transform((s) => s.replace(/[\s.-]/g, ""))
    .pipe(z.union([z.literal(""), z.string().regex(/^\+?\d{9,15}$/, "Introduce un teléfono válido")]))
    .transform((s) => s || null),
  email: z.email("Introduce un correo electrónico válido").trim(),
  domicilio: opcional(300),
});

export async function guardarTransportista(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  await exigirEmpleado();
  const valores = valoresDe(formData);
  const id = Number(texto(formData, "id")) || null;
  const datos = transportistaSchema.safeParse({
    nombre: texto(formData, "nombre"),
    cif: texto(formData, "cif"),
    telefono: texto(formData, "telefono"),
    email: texto(formData, "email"),
    domicilio: texto(formData, "domicilio"),
  });
  if (!datos.success) return { errores: erroresDe(datos.error), valores };
  try {
    if (id) await db().update(schema.transportistas).set(datos.data).where(eq(schema.transportistas.id, id));
    else await db().insert(schema.transportistas).values(datos.data);
  } catch (err) {
    if (esDuplicado(err)) {
      return { errores: { cif: "Ya hay un transportista con ese CIF" }, valores };
    }
    throw err;
  }
  refresh();
  return { ok: true, mensaje: id ? "Transportista actualizado." : "Transportista añadido." };
}
