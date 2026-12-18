"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { esDuplicado, mensajePg } from "@/db/errores";
import { erroresDe, texto, valoresDe, type EstadoFormulario } from "@/lib/formularios";
import { exigirEmpleado, usuarioActual } from "@/modules/usuarios/sesion";
import { verificarTokenEncuesta } from "./token";

const valoracionSchema = z.object({
  valoracion: z.coerce
    .number("Elige una puntuación de 1 a 5 estrellas")
    .int("Elige una puntuación de 1 a 5 estrellas")
    .min(1, "Elige una puntuación de 1 a 5 estrellas")
    .max(5, "Elige una puntuación de 1 a 5 estrellas"), // REST-002
  comentario: z
    .string()
    .trim()
    .max(2000, "Máximo 2000 caracteres")
    .transform((s) => (s === "" ? null : s)),
});

/**
 * E1a / E1b — CU-019. Who is rating comes from the signed link (E1a) or from the
 * session (E1b), never from a plain form field. The database enforces REST-002,
 * REST-003 and REST-004 as well.
 */
export async function enviarValoracion(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const valores = valoresDe(formData);
  const token = texto(formData, "t");
  let porteId: number;
  let clienteId: number;
  let gracias: string;

  if (token) {
    const ok = verificarTokenEncuesta(token);
    if (!ok) return { error: "El enlace de la encuesta no es válido." };
    ({ porteId, clienteId } = ok);
    gracias = `/valorar/gracias?t=${encodeURIComponent(token)}`;
  } else {
    const usuario = await usuarioActual();
    if (!usuario?.clienteId) return { error: "Inicia sesión para valorar el servicio." };
    porteId = Number(texto(formData, "porteId"));
    clienteId = usuario.clienteId;
    gracias = `/valorar/gracias?porte=${porteId}`;
  }

  const datos = valoracionSchema.safeParse({
    valoracion: texto(formData, "valoracion") || undefined,
    comentario: texto(formData, "comentario"),
  });
  if (!datos.success) return { errores: erroresDe(datos.error), valores };

  try {
    await db().insert(schema.encuestas).values({ porteId, clienteId, ...datos.data });
  } catch (err) {
    if (esDuplicado(err)) return { error: "Ya has valorado este porte. ¡Gracias!" };
    if (mensajePg(err)) return { error: "Solo se pueden valorar portes completados en los que hayas participado." };
    console.error("enviarValoracion", err);
    return { error: "No hemos podido guardar tu valoración. Inténtalo de nuevo en unos minutos.", valores };
  }
  redirect(gracias);
}

/**
 * G4 «Anotadas por el personal»: a client answers the survey by phone or in
 * person and an employee writes it down. Same rules as the web survey
 * (REST-002…004, enforced again by the database), plus who recorded it.
 */
export async function registrarEncuestaPersonal(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const empleado = await exigirEmpleado("/gestion/encuestas");
  const valores = valoresDe(formData);
  const [porte, cliente] = texto(formData, "porteCliente").split(":").map(Number);
  if (!Number.isInteger(porte) || !Number.isInteger(cliente) || porte <= 0 || cliente <= 0) {
    return { errores: { porteCliente: "Elige el porte y el cliente que han respondido" }, valores };
  }
  const datos = valoracionSchema.safeParse({
    valoracion: texto(formData, "valoracion") || undefined,
    comentario: texto(formData, "comentario"),
  });
  if (!datos.success) return { errores: erroresDe(datos.error), valores };
  try {
    await db()
      .insert(schema.encuestas)
      .values({ porteId: porte, clienteId: cliente, registradaPor: empleado.id, ...datos.data });
  } catch (err) {
    if (esDuplicado(err)) return { error: "Ese cliente ya ha valorado este porte.", valores };
    if (mensajePg(err)) return { error: "Solo se pueden valorar portes completados del cliente elegido.", valores };
    throw err;
  }
  refresh();
  return { ok: true, mensaje: "Encuesta anotada." };
}
