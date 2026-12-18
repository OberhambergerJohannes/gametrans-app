"use server";

import { erroresDe, texto, valoresDe, type EstadoFormulario } from "@/lib/formularios";
import { tokenVinculo } from "@/modules/encuestas/token";
import { usuarioActual } from "@/modules/usuarios/sesion";
import { solicitarPorte } from "./solicitar";
import { solicitudPorteSchema, type SolicitudPorte } from "./validacion";

export type ResumenSolicitud = {
  porteId: number;
  codigo: string;
  email: string;
  personaContacto: string;
  empresa: string;
  telefono: string;
  tipoServicio: SolicitudPorte["tipoServicio"];
  origen: string;
  destino: string;
  fechaTransporte: string;
  mercancia: string;
  conCuenta: boolean;
  /** Signed link to claim these requests from a new account (only without an account). */
  vinculo?: string;
};

export type EstadoSolicitud = EstadoFormulario & { resumen?: ResumenSolicitud };

/**
 * W4 / C7 — CU-001: validate (CU-024), save, then confirm (CU-023).
 * On validation errors nothing is saved and the form is shown again with the
 * fields marked (W4b). The success state carries the summary for W5.
 */
export async function enviarSolicitud(_: EstadoSolicitud, formData: FormData): Promise<EstadoSolicitud> {
  const valores = valoresDe(formData);
  const datos = solicitudPorteSchema.safeParse({
    contacto: {
      personaContacto: texto(formData, "contacto.personaContacto"),
      empresa: texto(formData, "contacto.empresa"),
      email: texto(formData, "contacto.email"),
      telefono: texto(formData, "contacto.telefono"),
    },
    tipoServicio: formData.get("tipoServicio") ?? undefined,
    origen: texto(formData, "origen"),
    destino: texto(formData, "destino"),
    fechaTransporte: texto(formData, "fechaTransporte") || undefined,
    mercancia: texto(formData, "mercancia"),
    aceptaPrivacidad: formData.get("aceptaPrivacidad") === "on",
  });
  if (!datos.success) {
    return {
      error: "No se ha podido enviar la solicitud. Revisa los campos marcados en rojo.",
      errores: erroresDe(datos.error),
      valores,
    };
  }

  const usuario = await usuarioActual();
  try {
    const registrada = await solicitarPorte(datos.data, usuario);
    const d = datos.data;
    const conCuenta = usuario?.rol === "CLIENTE";
    return {
      ok: true,
      resumen: {
        porteId: registrada.porteId,
        codigo: registrada.codigo,
        email: registrada.email,
        personaContacto: d.contacto.personaContacto,
        empresa: d.contacto.empresa,
        telefono: d.contacto.telefono,
        tipoServicio: d.tipoServicio,
        origen: d.origen,
        destino: d.destino,
        fechaTransporte: d.fechaTransporte.toISOString(),
        mercancia: d.mercancia,
        conCuenta,
        vinculo: conCuenta ? undefined : tokenVinculo(registrada.clienteId),
      },
    };
  } catch (err) {
    // RQNF-002: if saving fails, the visitor is told so and nothing is confirmed.
    console.error("enviarSolicitud", err);
    return {
      error:
        "No hemos podido registrar tu solicitud por un problema técnico. No se ha guardado nada: inténtalo de nuevo o llámanos al 954 999 138.",
      valores,
    };
  }
}
