import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  AvisoIncidencia,
  codigoDe,
  ContactoGametrans,
  DocumentosCliente,
  Historial,
  ResumenCliente,
  Valoracion,
} from "@/components/detalle-porte";
import { Cargando, InsigniaEstado, Migas, Tarjeta, TituloTarjeta } from "@/components/ui";
import { detallePorteCliente } from "@/modules/portes/consultas";
import { exigirCliente } from "@/modules/usuarios/sesion";

/** C5 «Detalle del porte» — CU-010: state, history, documents and survey of one of the client's portes. */
export default function DetallePorte({ params }: PageProps<"/mis-portes/[id]">) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <Suspense fallback={<Cargando texto="Cargando el porte…" />}>
        <Detalle params={params} />
      </Suspense>
    </div>
  );
}

async function Detalle({ params }: { params: PageProps<"/mis-portes/[id]">["params"] }) {
  const { id } = await params;
  const usuario = await exigirCliente(`/mis-portes/${id}`);
  const porteId = Number(id);
  // REGN-009: a porte of another client is "not found", not "forbidden", so ids cannot be probed.
  const d = Number.isInteger(porteId) ? await detallePorteCliente(usuario.clienteId, porteId) : null;
  if (!d) notFound();
  const codigo = codigoDe(d);

  return (
    <>
      <Migas pasos={[{ texto: "Mis portes", href: "/mis-portes" }, { texto: codigo }]} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="flex flex-wrap items-center gap-3 text-3xl font-bold sm:text-4xl">
          Porte {codigo}
          <InsigniaEstado estado={d.porte.estadoActual} />
        </h1>
        <Valoracion d={d} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <AvisoIncidencia estado={d.porte.estadoActual} tuvoIncidencia={d.porte.tuvoIncidencia} historial={d.historial} />
          <Tarjeta>
            <TituloTarjeta icono="paquete" extra={<InsigniaEstado estado={d.porte.estadoActual} />}>
              Resumen del porte
            </TituloTarjeta>
            <p className="mb-4 font-display text-2xl font-semibold">{codigo}</p>
            <ResumenCliente d={d} />
          </Tarjeta>
          <Tarjeta>
            <TituloTarjeta icono="reloj">Historial</TituloTarjeta>
            <Historial historial={d.historial} estado={d.porte.estadoActual} conAutor={false} />
          </Tarjeta>
          <Tarjeta>
            <TituloTarjeta icono="documento">Documentos</TituloTarjeta>
            <DocumentosCliente d={d} />
          </Tarjeta>
        </div>
        <aside>
          <ContactoGametrans />
        </aside>
      </div>
    </>
  );
}
