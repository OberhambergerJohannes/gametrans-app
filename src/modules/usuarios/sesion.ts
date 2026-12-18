import "server-only";
import { eq } from "drizzle-orm";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { db, schema } from "@/db";
import { supabaseServer } from "@/lib/supabase/server";

export type UsuarioSesion = {
  id: string;
  email: string;
  nombreUsuario: string;
  rol: "CLIENTE" | "EMPLEADO";
  clienteId: number | null;
  nombre: string;
  /** Staff only: «Jefe de tráfico», «Administración»… */
  puesto: string | null;
};

/**
 * Data Access Layer entry point: the authoritative session check.
 * Verifies the JWT (getClaims) and loads the user's role from the database.
 */
export const usuarioActual = cache(async (): Promise<UsuarioSesion | null> => {
  // Local build/dev without secrets: nobody is signed in (still per request, never prerendered).
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    await connection();
    return null;
  }
  // The Supabase client reads the clock (session expiry) as soon as it loads the
  // cookies. With partial prefetching, cookies() can resolve during a runtime
  // prerender, so mark everything after this point as request-time IO; otherwise
  // Next.js aborts with "blocking-prerender-current-time".
  await io();
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;

  const [fila] = await db()
    .select({
      id: schema.usuarios.id,
      email: schema.usuarios.email,
      nombreUsuario: schema.usuarios.nombreUsuario,
      rol: schema.usuarios.rol,
      clienteId: schema.clientes.id,
      nombreCliente: schema.clientes.nombre,
      nombreEmpleado: schema.empleados.nombre,
      puesto: schema.empleados.puesto,
    })
    .from(schema.usuarios)
    .leftJoin(schema.clientes, eq(schema.clientes.usuarioId, schema.usuarios.id))
    .leftJoin(schema.empleados, eq(schema.empleados.usuarioId, schema.usuarios.id))
    .where(eq(schema.usuarios.id, id))
    .limit(1);

  if (!fila) return null;
  return {
    id: fila.id,
    email: fila.email,
    nombreUsuario: fila.nombreUsuario,
    rol: fila.rol,
    clienteId: fila.clienteId,
    nombre: fila.nombreEmpleado ?? fila.nombreCliente ?? fila.nombreUsuario,
    puesto: fila.puesto,
  };
});

/** REGN-009 / RQNF-010: only Gametrans staff reach the internal panel. */
export async function exigirEmpleado(siguiente = "/gestion/portes"): Promise<UsuarioSesion> {
  const u = await usuarioActual();
  if (!u) redirect(`/acceder?siguiente=${encodeURIComponent(siguiente)}`);
  if (u.rol !== "EMPLEADO") redirect("/mis-portes");
  return u;
}

export async function exigirCliente(siguiente = "/mis-portes"): Promise<UsuarioSesion & { clienteId: number }> {
  const u = await usuarioActual();
  if (!u) redirect(`/acceder?siguiente=${encodeURIComponent(siguiente)}`);
  if (u.rol !== "CLIENTE" || u.clienteId == null) redirect("/gestion/portes");
  return { ...u, clienteId: u.clienteId };
}
