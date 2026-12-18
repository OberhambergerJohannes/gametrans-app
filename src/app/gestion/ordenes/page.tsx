import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icono } from "@/components/iconos";
import { boton, Cargando, entrada, InsigniaEstado, selector, Vacio } from "@/components/ui";
import { diaMes } from "@/lib/formato";
import { leerFiltrosDocumentos, listarOrdenes } from "@/modules/documentos/consultas";
import { codigoOrden, codigoPorte, ETIQUETA_SERVICIO } from "@/modules/portes/codigos";
import { listaClientes, listaTransportistas } from "@/modules/portes/consultas";
import { exigirEmpleado } from "@/modules/usuarios/sesion";

export const metadata: Metadata = { title: "Órdenes de carga" };

/** G2 list — CU-018: load orders by client, carrier and date. */
export default function Ordenes({ searchParams }: PageProps<"/gestion/ordenes">) {
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold sm:text-4xl">Órdenes de carga</h1>
        <Link href="/gestion/ordenes/nueva" className={boton.primario}>
          <Icono nombre="mas" className="size-4" />
          Nueva orden (solicitud por teléfono)
        </Link>
      </div>
      <Suspense fallback={<Cargando />}>
        <Listado searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Listado({ searchParams }: { searchParams: PageProps<"/gestion/ordenes">["searchParams"] }) {
  await exigirEmpleado("/gestion/ordenes");
  const f = leerFiltrosDocumentos(await searchParams);
  const [ordenes, clientes, transportistas] = await Promise.all([listarOrdenes(f), listaClientes(), listaTransportistas()]);
  return (
    <>
      <form className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_9.5rem_9.5rem_1fr_auto] lg:items-end">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Cliente
          <select name="cliente" defaultValue={f.clienteId ?? ""} className={selector}>
            <option value="">Todos los clientes</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Transportista
          <select name="transportista" defaultValue={f.transportistaId ?? ""} className={selector}>
            <option value="">Todos</option>
            {transportistas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Desde
          <input type="date" name="desde" defaultValue={f.desde} className={entrada} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Hasta
          <input type="date" name="hasta" defaultValue={f.hasta} className={entrada} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Buscar
          <input type="search" name="q" defaultValue={f.q} placeholder="Origen, destino, mercancía o cliente" className={entrada} />
        </label>
        <div className="flex gap-2">
          <button type="submit" className={boton.oscuro}>
            Filtrar
          </button>
          <Link href="/gestion/ordenes" className="self-center px-2 text-sm font-semibold hover:text-marca">
            Limpiar
          </Link>
        </div>
      </form>
      {ordenes.length === 0 ? (
        <Vacio>No hay órdenes de carga con estos filtros.</Vacio>
      ) : (
        <div className="overflow-x-auto rounded-tarjeta border border-borde bg-white">
          <table className="w-full min-w-[62rem] text-sm">
            <thead className="bg-fondo-alt text-left text-gris">
              <tr>
                {["Número", "Porte", "Cliente", "Transportista", "Ruta", "Tipo", "Recogida", "Estado", ""].map((h, i) => (
                  <th key={i} scope="col" className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {ordenes.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3.5 font-semibold whitespace-nowrap">{codigoOrden(o.id, o.creadoEn)}</td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <Link href={`/gestion/portes/${o.porteId}`} className="hover:text-marca">
                      {codigoPorte(o.porteId, o.porteCreadoEn)}
                    </Link>
                  </td>
                  <td className="px-4 py-3.5">{o.cliente}</td>
                  <td className="px-4 py-3.5">
                    {o.transportista ?? <span className="text-gris">Sin asignar</span>}
                    {o.enviadaEn ? <span className="block text-xs text-green-700">Enviada</span> : null}
                  </td>
                  <td className="px-4 py-3.5">
                    {o.origen} → {o.destino}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">{ETIQUETA_SERVICIO[o.tipoServicio]}</td>
                  <td className="px-4 py-3.5">{diaMes(o.fechaTransporte)}</td>
                  <td className="px-4 py-3.5">
                    <InsigniaEstado estado={o.estado} />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-4 whitespace-nowrap">
                      <Link href={`/gestion/ordenes/${o.id}`} className="font-semibold hover:text-marca">
                        Abrir
                      </Link>
                      <a href={`/documentos/ordenes/${o.id}`} target="_blank" rel="noopener" className="flex items-center gap-1 font-semibold hover:text-marca">
                        <Icono nombre="descarga" className="size-4" />
                        PDF
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-sm text-tinta-suave">
        {ordenes.length} {ordenes.length === 1 ? "orden" : "órdenes"}
        {ordenes.length === 200 ? " (se muestran las 200 más recientes; usa los filtros para acotar)" : ""}.
      </p>
    </>
  );
}
