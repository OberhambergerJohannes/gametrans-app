"use server";

import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { appUrl } from "@/lib/env";
import { erroresDe, rutaSegura, texto, valoresDe, type EstadoFormulario } from "@/lib/formularios";
import { supabaseServer } from "@/lib/supabase/server";
import { verificarTokenVinculo } from "@/modules/encuestas/token";
import { exigirCliente } from "./sesion";
import {
  accesoSchema,
  cambioContrasenaSchema,
  nuevaContrasenaSchema,
  perfilSchema,
  registroSchema,
} from "./validacion";

const ERROR_SERVICIO = "No hemos podido completar la operación. Inténtalo de nuevo en unos minutos o llámanos al 954 999 138.";

async function nombreUsuarioOcupado(nombreUsuario: string, excepto?: string) {
  const condicion = eq(sql`lower(${schema.usuarios.nombreUsuario})`, nombreUsuario.toLowerCase());
  const [fila] = await db()
    .select({ id: schema.usuarios.id })
    .from(schema.usuarios)
    .where(excepto ? and(condicion, ne(schema.usuarios.id, excepto)) : condicion)
    .limit(1);
  return Boolean(fila);
}

/** C1 — CU-011: sign in; staff go to the internal panel, clients to their portes (RQG-004). */
export async function iniciarSesion(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const valores = valoresDe(formData);
  const datos = accesoSchema.safeParse({ email: texto(formData, "email"), contrasena: texto(formData, "contrasena") });
  if (!datos.success) return { errores: erroresDe(datos.error), valores };

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: datos.data.email,
    password: datos.data.contrasena,
  });
  if (error || !data.user) {
    return { error: "El correo o la contraseña no son correctos.", valores };
  }
  const [usuario] = await db()
    .select({ rol: schema.usuarios.rol })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.id, data.user.id))
    .limit(1);
  const inicio = usuario?.rol === "EMPLEADO" ? "/gestion/portes" : "/mis-portes";
  const siguiente = rutaSegura(texto(formData, "siguiente"), inicio);
  // A client is never sent into the internal panel, even if `siguiente` points there.
  redirect(usuario?.rol !== "EMPLEADO" && siguiente.startsWith("/gestion") ? inicio : siguiente);
}

/** C2 — CU-011: register a client account. Email confirmation is off, so it signs in straight away. */
export async function crearCuenta(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const valores = valoresDe(formData);
  const datos = registroSchema.safeParse({
    nombreUsuario: texto(formData, "nombreUsuario"),
    email: texto(formData, "email"),
    contrasena: texto(formData, "contrasena"),
    nombre: texto(formData, "nombre"),
    telefono: texto(formData, "telefono"),
    domicilioOficinas: texto(formData, "domicilioOficinas"),
    domicilioCargas: texto(formData, "domicilioCargas"),
    formaPago: texto(formData, "formaPago"),
    aceptaPrivacidad: formData.get("aceptaPrivacidad") === "on",
  });
  if (!datos.success) {
    return { error: "Revisa los campos marcados en rojo.", errores: erroresDe(datos.error), valores };
  }
  const d = datos.data;
  if (await nombreUsuarioOcupado(d.nombreUsuario)) {
    return { errores: { nombreUsuario: "Ese nombre de usuario ya está en uso" }, valores };
  }

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email: d.email,
    password: d.contrasena,
    options: {
      data: {
        nombre_usuario: d.nombreUsuario,
        nombre: d.nombre,
        telefono: d.telefono,
        domicilio_oficinas: d.domicilioOficinas,
        domicilio_cargas: d.domicilioCargas,
        forma_pago: d.formaPago,
      },
    },
  });
  if (error) {
    if (/registered|exists/i.test(error.message)) {
      return { errores: { email: "Ya existe una cuenta con este correo. Inicia sesión o recupera tu contraseña." }, valores };
    }
    if (/password/i.test(error.message)) return { errores: { contrasena: "Elige una contraseña más segura" }, valores };
    console.error("crearCuenta", error);
    return { error: ERROR_SERVICIO, valores };
  }
  // Supabase answers an existing email with an obfuscated user without identities.
  if (data.user && data.user.identities?.length === 0) {
    return { errores: { email: "Ya existe una cuenta con este correo. Inicia sesión o recupera tu contraseña." }, valores };
  }
  if (data.user) {
    await vincularSolicitudesAnteriores(data.user.id, texto(formData, "vincular")).catch((err) =>
      console.error("vincularSolicitudesAnteriores", err),
    );
  }
  redirect(rutaSegura(texto(formData, "siguiente"), "/mis-portes"));
}

/**
 * W5 → C2: moves the requests sent without an account (signed link from W5)
 * to the client record of the new account, so they appear in «Mis portes».
 */
async function vincularSolicitudesAnteriores(usuarioId: string, token: string) {
  const anterior = verificarTokenVinculo(token);
  if (!anterior) return;
  await db().transaction(async (tx) => {
    const [viejo] = await tx
      .select({ id: schema.clientes.id })
      .from(schema.clientes)
      .where(and(eq(schema.clientes.id, anterior), isNull(schema.clientes.usuarioId)))
      .for("update");
    const [nuevo] = await tx
      .select({ id: schema.clientes.id })
      .from(schema.clientes)
      .where(eq(schema.clientes.usuarioId, usuarioId));
    if (!viejo || !nuevo) return;
    await tx.update(schema.ordenesCarga).set({ clienteId: nuevo.id }).where(eq(schema.ordenesCarga.clienteId, viejo.id));
    await tx.update(schema.albaranes).set({ clienteId: nuevo.id }).where(eq(schema.albaranes.clienteId, viejo.id));
    await tx.update(schema.encuestas).set({ clienteId: nuevo.id }).where(eq(schema.encuestas.clienteId, viejo.id));
    await tx.delete(schema.clientes).where(eq(schema.clientes.id, viejo.id));
  });
}

/** C3 step 1 — always the same answer, so nobody can find out which emails are registered. */
export async function solicitarRecuperacion(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const email = texto(formData, "email").trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return { errores: { email: "Introduce un correo electrónico válido" }, valores: { email } };
  }
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${appUrl()}/auth/confirm?siguiente=/recuperar-contrasena/nueva`,
  });
  if (error && !/not found|rate/i.test(error.message)) console.error("solicitarRecuperacion", error);
  return { ok: true, mensaje: "Si el correo está registrado, recibirás un mensaje con el enlace en unos minutos." };
}

/** C3 step 2 — the recovery link has already opened a session. */
export async function guardarNuevaContrasena(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const datos = nuevaContrasenaSchema.safeParse({
    nueva: texto(formData, "nueva"),
    confirmacion: texto(formData, "confirmacion"),
  });
  if (!datos.success) return { errores: erroresDe(datos.error) };

  const supabase = await supabaseServer();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "El enlace ha caducado. Vuelve a solicitar uno nuevo." };
  const { error } = await supabase.auth.updateUser({ password: datos.data.nueva });
  if (error) {
    if (/different|same/i.test(error.message)) return { errores: { nueva: "La nueva contraseña debe ser distinta de la anterior" } };
    return { error: ERROR_SERVICIO };
  }
  const [usuario] = await db()
    .select({ rol: schema.usuarios.rol })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.id, sesion.user.id))
    .limit(1);
  redirect(usuario?.rol === "EMPLEADO" ? "/gestion/portes" : "/mis-portes");
}

export async function cerrarSesion() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/");
}

/** C8 — CU-012: profile data used to autocomplete requests (RQG-006). */
export async function guardarPerfil(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirCliente("/mi-cuenta");
  const valores = valoresDe(formData);
  const datos = perfilSchema.safeParse({
    nombreUsuario: texto(formData, "nombreUsuario"),
    nombre: texto(formData, "nombre"),
    telefono: texto(formData, "telefono"),
    domicilioOficinas: texto(formData, "domicilioOficinas"),
    domicilioCargas: texto(formData, "domicilioCargas"),
    formaPago: texto(formData, "formaPago"),
    personaContacto: texto(formData, "personaContacto"),
    cif: texto(formData, "cif"),
    avisoCorreo: formData.get("avisoCorreo") === "on",
    avisoSms: formData.get("avisoSms") === "on",
    avisoEncuesta: formData.get("avisoEncuesta") === "on",
  });
  if (!datos.success) {
    return { error: "No se han guardado los cambios. Revisa los campos marcados.", errores: erroresDe(datos.error), valores };
  }
  const { nombreUsuario, ...cliente } = datos.data;
  if (await nombreUsuarioOcupado(nombreUsuario, usuario.id)) {
    return { errores: { nombreUsuario: "Ese nombre de usuario ya está en uso" }, valores };
  }
  await db().transaction(async (tx) => {
    await tx.update(schema.usuarios).set({ nombreUsuario }).where(eq(schema.usuarios.id, usuario.id));
    await tx.update(schema.clientes).set(cliente).where(eq(schema.clientes.id, usuario.clienteId));
  });
  refresh();
  return { ok: true, mensaje: "Cambios guardados." };
}

/** C8 — change password, checking the current one first. */
export async function cambiarContrasena(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirCliente("/mi-cuenta");
  const datos = cambioContrasenaSchema.safeParse({ actual: texto(formData, "actual"), nueva: texto(formData, "nueva") });
  if (!datos.success) return { errores: erroresDe(datos.error) };

  const supabase = await supabaseServer();
  const comprobacion = await supabase.auth.signInWithPassword({ email: usuario.email, password: datos.data.actual });
  if (comprobacion.error) return { errores: { actual: "La contraseña actual no es correcta" } };
  const { error } = await supabase.auth.updateUser({ password: datos.data.nueva });
  if (error) {
    if (/different|same/i.test(error.message)) return { errores: { nueva: "La nueva contraseña debe ser distinta de la actual" } };
    return { error: ERROR_SERVICIO };
  }
  return { ok: true, mensaje: "Contraseña actualizada." };
}
