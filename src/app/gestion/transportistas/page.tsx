import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioTransportista } from "@/components/formularios-varios";
import { Cargando, Tarjeta, TituloTarjeta, Vacio } from "@/components/ui";
import { listaTransportistas } from "@/modules/portes/consultas";
import { exigirEmpleado } from "@/modules/usuarios/sesion";

export const metadata: Metadata = { title: "Transportistas" };

/** RQI-002: carriers that receive load orders. */
export default function Transportistas() {
  return (
    <>
      <h1 className="mb-2 text-3xl font-bold sm:text-4xl">Transportistas</h1>
      <p className="mb-6 text-tinta-suave">Empresas y autónomos a los que se envían las órdenes de carga.</p>
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  await exigirEmpleado("/gestion/transportistas");
  const lista = await listaTransportistas();
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_26rem] lg:items-start">
      <div className="space-y-4">
        {lista.length === 0 ? <Vacio>Todavía no hay transportistas.</Vacio> : null}
        {lista.map((t) => (
          <details key={t.id} className="group rounded-tarjeta border border-borde bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-semibold">{t.nombre}</span>
                <span className="text-sm text-tinta-suave">
                  {t.cif} · {t.email}
                  {t.telefono ? ` · ${t.telefono}` : ""}
                </span>
              </span>
              <span className="text-sm font-semibold text-marca group-open:hidden">Editar</span>
            </summary>
            <div className="border-t border-borde p-4">
              <FormularioTransportista t={t} />
            </div>
          </details>
        ))}
      </div>
      <Tarjeta>
        <TituloTarjeta icono="mas">Nuevo transportista</TituloTarjeta>
        <FormularioTransportista />
      </Tarjeta>
    </div>
  );
}
