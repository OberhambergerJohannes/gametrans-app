import { eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Icono } from "@/components/iconos";
import { FormularioContrasena, FormularioPerfil } from "@/components/formulario-perfil";
import { Cargando, Tarjeta } from "@/components/ui";
import { db, schema } from "@/db";
import { cerrarSesion } from "@/modules/usuarios/acciones";
import { exigirCliente } from "@/modules/usuarios/sesion";

export const metadata: Metadata = { title: "Mi cuenta" };

/** C8 «Mi cuenta» — CU-012. */
export default function MiCuenta() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-3xl font-bold sm:text-4xl">Mi cuenta</h1>
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </div>
  );
}

const iniciales = (s: string) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

async function Contenido() {
  const usuario = await exigirCliente("/mi-cuenta");
  const [[c], [{ portes }]] = await Promise.all([
    db().select().from(schema.clientes).where(eq(schema.clientes.id, usuario.clienteId)).limit(1),
    db()
      .select({ portes: sql<number>`count(DISTINCT ${schema.ordenesCarga.porteId})::int` })
      .from(schema.ordenesCarga)
      .where(eq(schema.ordenesCarga.clienteId, usuario.clienteId)),
  ]);
  const persona = c.personaContacto || c.nombre;
  const desde = c.creadoEn.toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "Europe/Madrid" });

  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_1fr] lg:items-start">
      <Tarjeta className="text-center">
        <span className="mx-auto grid size-18 place-items-center rounded-full bg-marca text-lg font-bold text-white">{iniciales(persona)}</span>
        <p className="mt-3 font-display text-lg font-semibold">{persona}</p>
        {c.personaContacto ? <p className="text-sm text-gris">{c.nombre}</p> : null}
        <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
          <span className="size-1.5 rounded-full bg-blue-600" /> Cliente
        </span>
        <dl className="mt-5 space-y-3 border-t border-borde pt-4 text-left text-sm">
          <div className="flex justify-between">
            <dt className="text-gris">Portes pedidos</dt>
            <dd className="font-semibold">{portes}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-gris">Cliente desde</dt>
            <dd className="font-semibold">{desde}</dd>
          </div>
        </dl>
        <form action={cerrarSesion} className="mt-4 text-left">
          <button type="submit" className="flex items-center gap-2 px-2 py-1 text-sm font-semibold hover:text-marca">
            <Icono nombre="salir" className="size-4" />
            Cerrar sesión
          </button>
        </form>
      </Tarjeta>
      <div className="space-y-6">
        <FormularioPerfil
          perfil={{
            nombreUsuario: usuario.nombreUsuario,
            email: usuario.email,
            personaContacto: c.personaContacto,
            telefono: c.telefono,
            nombre: c.nombre,
            cif: c.cif,
            domicilioOficinas: c.domicilioOficinas,
            domicilioCargas: c.domicilioCargas,
            formaPago: c.formaPago,
            avisoCorreo: c.avisoCorreo,
            avisoSms: c.avisoSms,
            avisoEncuesta: c.avisoEncuesta,
          }}
        />
        <FormularioContrasena />
      </div>
    </div>
  );
}
