"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { db, schema, type Tx } from "@/db";
import { texto, type EstadoFormulario } from "@/lib/formularios";
import { urlEncuesta } from "@/modules/encuestas/token";
import { encolar, procesarNotificaciones } from "@/modules/notificaciones/outbox";
import { cambioEstado, cancelacion } from "@/modules/notificaciones/plantillas";
import { exigirEmpleado } from "@/modules/usuarios/sesion";
import { codigoPorte, ETIQUETA_ESTADO, TRANSICIONES, type EstadoPorte } from "./codigos";

const ESTADOS_SELECCIONABLES: EstadoPorte[] = ["PENDIENTE", "EN_PROGRESO", "INCIDENTADO", "COMPLETADO"];

/** Every client with a load order in the porte, with the data their email needs. */
async function clientesDelPorte(tx: Tx, porteId: number, creadoEn: Date) {
  const filas = await tx
    .select({
      clienteId: schema.ordenesCarga.clienteId,
      email: schema.clientes.email,
      avisoCorreo: schema.clientes.avisoCorreo,
      avisoEncuesta: schema.clientes.avisoEncuesta,
      origen: schema.ordenesCarga.origen,
      destino: schema.ordenesCarga.destino,
      tipoServicio: schema.ordenesCarga.tipoServicio,
      fechaTransporte: schema.ordenesCarga.fechaTransporte,
    })
    .from(schema.ordenesCarga)
    .innerJoin(schema.clientes, eq(schema.clientes.id, schema.ordenesCarga.clienteId))
    .where(eq(schema.ordenesCarga.porteId, porteId));
  return filas.map((f) => ({ ...f, codigo: codigoPorte(porteId, creadoEn) }));
}

/**
 * G1 — CU-004 / CU-007 / CU-009: change the state of a porte. The change, its
 * history entry (RQF-002) and the emails to every client of the porte
 * (CU-025 / CU-028) are saved together; emails go out after the commit and a
 * sending failure never undoes the change (RQF-006).
 */
export async function actualizarEstado(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const empleado = await exigirEmpleado();
  const porteId = Number(texto(formData, "porteId"));
  const nuevo = texto(formData, "estado") as EstadoPorte;
  const comentario = texto(formData, "comentario").trim().slice(0, 2000) || null;
  /** G1 «Enviar correo al cliente…»: staff may skip the routine email; incidents are always notified (CU-028). */
  const avisar = formData.get("avisar") === "on";
  const valores = { estado: nuevo, comentario: comentario ?? "", avisar: avisar ? "on" : "" };

  if (!Number.isInteger(porteId) || !ESTADOS_SELECCIONABLES.includes(nuevo)) {
    return { error: "Elige un estado válido.", valores };
  }

  const resultado = await db().transaction(async (tx): Promise<EstadoFormulario & { ids?: number[] }> => {
    const [porte] = await tx.select().from(schema.portes).where(eq(schema.portes.id, porteId)).for("update");
    if (!porte) return { error: "Ese porte ya no existe." };
    const actual = porte.estadoActual;
    if (actual === nuevo) return { errores: { estado: `El porte ya está ${ETIQUETA_ESTADO[nuevo].toLowerCase()}` }, valores };
    if (!TRANSICIONES[actual].includes(nuevo)) {
      return {
        errores: {
          estado: `Un porte ${ETIQUETA_ESTADO[actual].toLowerCase()} no puede pasar a ${ETIQUETA_ESTADO[nuevo].toLowerCase()}`,
        },
        valores,
      };
    }
    // REGN-004: an incident, and its resolution, must always be explained.
    const esIncidencia = nuevo === "INCIDENTADO" || actual === "INCIDENTADO";
    if (esIncidencia && !comentario) {
      return {
        errores: {
          comentario:
            nuevo === "INCIDENTADO"
              ? "Explica qué ha pasado: el cliente recibirá este comentario"
              : "Explica cómo se ha resuelto la incidencia: el cliente recibirá este comentario",
        },
        valores,
      };
    }

    await tx.insert(schema.cambiosEstado).values({ porteId, estado: nuevo, comentario, autorId: empleado.id });

    const clientes = await clientesDelPorte(tx, porteId, porte.creadoEn);
    // Incidents always reach the client; routine changes respect the staff choice and the client's «Avisos».
    const avisados = clientes.filter((c) => esIncidencia || (avisar && (c.avisoCorreo || nuevo === "COMPLETADO")));
    const ids = await encolar(
      tx,
      avisados.map((c) => ({
        tipo: esIncidencia ? ("INCIDENCIA" as const) : ("CAMBIO_ESTADO" as const),
        destinatario: c.email,
        porteId,
        ...cambioEstado(
          c,
          nuevo,
          comentario,
          nuevo === "COMPLETADO" && c.avisoEncuesta ? urlEncuesta(porteId, c.clienteId) : undefined,
        ),
      })),
    );
    const aviso =
      avisados.length === 0
        ? "No se ha enviado ningún correo."
        : avisados.length === 1
          ? "Se ha avisado al cliente por correo."
          : `Se ha avisado a ${avisados.length} clientes por correo.`;
    return { ok: true, mensaje: `Estado actualizado a ${ETIQUETA_ESTADO[nuevo]}. ${aviso}`, ids };
  });

  if (resultado.ids?.length) {
    const ids = resultado.ids;
    after(() => procesarNotificaciones({ ids }).catch(() => undefined));
  }
  if (resultado.ok) refresh();
  return { ok: resultado.ok, mensaje: resultado.mensaje, error: resultado.error, errores: resultado.errores, valores: resultado.ok ? undefined : resultado.valores };
}

/**
 * G3c — CU-006: cancel/delete a porte after an explicit confirmation (REGN-005),
 * keeping its history, and tell every client (CU-026).
 */
export async function eliminarPorte(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const empleado = await exigirEmpleado();
  const porteId = Number(texto(formData, "porteId"));
  const motivo = texto(formData, "motivo").trim().slice(0, 1000) || null;
  if (texto(formData, "confirmar") !== "si") {
    return { error: "Confirma la eliminación para continuar. El porte no se ha modificado." };
  }

  const resultado = await db().transaction(async (tx): Promise<{ error?: string; ids?: number[]; codigo?: string }> => {
    const [porte] = await tx.select().from(schema.portes).where(eq(schema.portes.id, porteId)).for("update");
    if (!porte) return { error: "Ese porte ya no existe." };
    if (!TRANSICIONES[porte.estadoActual].includes("CANCELADO")) {
      return {
        error: `Un porte ${ETIQUETA_ESTADO[porte.estadoActual].toLowerCase()} no se puede eliminar. Solo se eliminan portes pendientes o en progreso.`,
      };
    }
    await tx.insert(schema.cambiosEstado).values({
      porteId,
      estado: "CANCELADO",
      comentario: motivo ?? "Porte cancelado por Grupo Gametrans.",
      autorId: empleado.id,
    });
    await tx
      .update(schema.portes)
      .set({ eliminadoEn: new Date(), motivoEliminacion: motivo })
      .where(eq(schema.portes.id, porteId));
    const clientes = await clientesDelPorte(tx, porteId, porte.creadoEn);
    const ids = await encolar(
      tx,
      clientes.map((c) => ({ tipo: "CANCELACION" as const, destinatario: c.email, porteId, ...cancelacion(c, motivo) })),
    );
    return { ids, codigo: codigoPorte(porteId, porte.creadoEn) };
  });

  if (resultado.error) return { error: resultado.error };
  const ids = resultado.ids ?? [];
  after(() => procesarNotificaciones({ ids }).catch(() => undefined));
  redirect(`/gestion/portes?eliminado=${encodeURIComponent(resultado.codigo ?? "")}`);
}

/**
 * G1 «Revisar solicitud» (CU-004): Tráfico accepts a PENDIENTE request, which
 * starts the service (EN_PROGRESO), or rejects it, which cancels it with a
 * reason (REGN-002). Either way the client receives the comment by email
 * (CU-025 / CU-026) and the decision is kept in the history (RQF-002).
 */
export async function revisarSolicitud(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const empleado = await exigirEmpleado();
  const porteId = Number(texto(formData, "porteId"));
  const decision = texto(formData, "decision");
  const comentario = texto(formData, "comentario").trim().slice(0, 2000) || null;
  const valores = { decision, comentario: comentario ?? "" };

  if (decision !== "aceptar" && decision !== "rechazar") {
    return { errores: { decision: "Elige si aceptas o rechazas la solicitud" }, valores };
  }
  if (decision === "rechazar" && !comentario) {
    return { errores: { comentario: "Escribe el motivo del rechazo: el cliente lo recibirá por correo" }, valores };
  }
  const nuevo: EstadoPorte = decision === "aceptar" ? "EN_PROGRESO" : "CANCELADO";

  const resultado = await db().transaction(async (tx): Promise<{ error?: string; ids?: number[]; codigo?: string }> => {
    const [porte] = await tx.select().from(schema.portes).where(eq(schema.portes.id, porteId)).for("update");
    if (!porte) return { error: "Esa solicitud ya no existe." };
    if (porte.estadoActual !== "PENDIENTE") {
      return { error: `Esta solicitud ya se revisó: ahora está ${ETIQUETA_ESTADO[porte.estadoActual].toLowerCase()}.` };
    }
    await tx.insert(schema.cambiosEstado).values({
      porteId,
      estado: nuevo,
      comentario: comentario ?? "Solicitud aceptada por Tráfico.",
      autorId: empleado.id,
    });
    const clientes = await clientesDelPorte(tx, porteId, porte.creadoEn);
    const ids = await encolar(
      tx,
      clientes.map((c) =>
        nuevo === "CANCELADO"
          ? { tipo: "CANCELACION" as const, destinatario: c.email, porteId, ...cancelacion(c, comentario) }
          : { tipo: "CAMBIO_ESTADO" as const, destinatario: c.email, porteId, ...cambioEstado(c, nuevo, comentario) },
      ),
    );
    return { ids, codigo: codigoPorte(porteId, porte.creadoEn) };
  });

  if (resultado.error) return { error: resultado.error, valores };
  const ids = resultado.ids ?? [];
  after(() => procesarNotificaciones({ ids }).catch(() => undefined));
  redirect(
    `/gestion/portes?${decision === "aceptar" ? "aceptado" : "rechazado"}=${encodeURIComponent(resultado.codigo ?? "")}`,
  );
}
