import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { after } from "next/server";
import { db, schema } from "@/db";
import { appUrl, env } from "@/lib/env";
import { encolar, procesarNotificaciones } from "@/modules/notificaciones/outbox";
import { avisoTrafico, recepcionCliente } from "@/modules/notificaciones/plantillas";
import type { UsuarioSesion } from "@/modules/usuarios/sesion";
import { codigoPorte } from "./codigos";
import type { SolicitudPorte } from "./validacion";

export type SolicitudRegistrada = { porteId: number; clienteId: number; codigo: string; email: string };

/**
 * CU-001 Solicitar nuevo porte — operación del sistema `solicitarPorte`.
 *
 * Everything happens in ONE transaction: client, porte, orden de carga, initial
 * PENDIENTE state (RQF-001, RQF-002) and the queued emails. Only after the
 * commit do we confirm and send (RQF-007, REGN-006); a sending failure leaves
 * the request saved and the outbox retries it (RQF-006, REGN-007).
 */
export async function solicitarPorte(
  datos: SolicitudPorte,
  usuario: UsuarioSesion | null,
): Promise<SolicitudRegistrada> {
  const base = appUrl();

  const { porteId, clienteId, codigo, email, idsCorreo } = await db().transaction(async (tx) => {
    // RQF-004 / REGN-008: a signed-in client's request is linked to their account.
    let clienteId: number;
    let acuse = true;
    if (usuario?.rol === "CLIENTE" && usuario.clienteId) {
      clienteId = usuario.clienteId;
      // C8 «Avisos»: the client may turn off the acknowledgment email.
      const [prefs] = await tx
        .select({ avisoCorreo: schema.clientes.avisoCorreo })
        .from(schema.clientes)
        .where(eq(schema.clientes.id, clienteId));
      acuse = prefs?.avisoCorreo ?? true;
    } else {
      // Without an account: reuse an earlier account-less client with the same email.
      const [existente] = await tx
        .select({ id: schema.clientes.id })
        .from(schema.clientes)
        .where(
          and(
            isNull(schema.clientes.usuarioId),
            eq(sql`lower(${schema.clientes.email})`, datos.contacto.email.toLowerCase()),
          ),
        )
        .limit(1);
      const valores = {
        nombre: datos.contacto.empresa,
        personaContacto: datos.contacto.personaContacto,
        telefono: datos.contacto.telefono,
        email: datos.contacto.email,
      };
      if (existente) {
        await tx.update(schema.clientes).set(valores).where(eq(schema.clientes.id, existente.id));
        clienteId = existente.id;
      } else {
        const [nuevo] = await tx.insert(schema.clientes).values(valores).returning({ id: schema.clientes.id });
        clienteId = nuevo.id;
      }
    }

    const [porte] = await tx
      .insert(schema.portes)
      .values({})
      .returning({ id: schema.portes.id, creadoEn: schema.portes.creadoEn });

    await tx.insert(schema.ordenesCarga).values({
      porteId: porte.id,
      clienteId,
      tipoServicio: datos.tipoServicio,
      origen: datos.origen,
      destino: datos.destino,
      fechaTransporte: datos.fechaTransporte,
      mercancia: datos.mercancia,
    });

    await tx.insert(schema.cambiosEstado).values({
      porteId: porte.id,
      estado: "PENDIENTE",
      comentario: "Solicitud recibida a través de la web.",
    });

    const codigo = codigoPorte(porte.id, porte.creadoEn);
    const resumen = { codigo, ...datos };
    const recepcion = recepcionCliente(resumen, usuario ? `${base}/mis-portes/${porte.id}` : undefined);
    const trafico = avisoTrafico(resumen, datos.contacto.empresa, `${base}/gestion/portes/${porte.id}`);

    const idsCorreo = await encolar(tx, [
      ...(acuse ? [{ tipo: "RECEPCION_CLIENTE" as const, destinatario: datos.contacto.email, porteId: porte.id, ...recepcion }] : []),
      { tipo: "AVISO_TRAFICO", destinatario: env().TRAFICO_EMAIL, porteId: porte.id, ...trafico },
    ]);

    return { porteId: porte.id, clienteId, codigo, email: datos.contacto.email, idsCorreo };
  });

  // After the response: try to send right away; pg_cron retries anything left pending.
  after(() => procesarNotificaciones({ ids: idsCorreo }).catch(() => undefined));

  return { porteId, clienteId, codigo, email };
}
