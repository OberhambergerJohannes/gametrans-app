import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormularioAlbaran } from "@/components/formulario-albaran";
import { Icono } from "@/components/iconos";
import { boton, Cargando, entrada, selector, Tarjeta, TituloTarjeta, Vacio } from "@/components/ui";
import { fecha, fechaInput } from "@/lib/formato";
import { primero } from "@/lib/url";
import { leerFiltrosDocumentos, listarAlbaranes, ordenesParaAlbaran } from "@/modules/documentos/consultas";
import { codigoAlbaran, codigoOrden } from "@/modules/portes/codigos";
import { listaClientes } from "@/modules/portes/consultas";
import { exigirEmpleado } from "@/modules/usuarios/sesion";

export const metadata: Metadata = { title: "Albaranes" };

/** G7 «Albaranes» — CU-017 / CU-018. */
export default function Albaranes({ searchParams }: PageProps<"/gestion/albaranes">) {
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold sm:text-4xl">Albaranes</h1>
      <Suspense fallback={<Cargando />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/gestion/albaranes">["searchParams"] }) {
  await exigirEmpleado("/gestion/albaranes");
  const params = await searchParams;
  const f = leerFiltrosDocumentos(params);
  const [albaranes, clientes, ordenes] = await Promise.all([listarAlbaranes(f), listaClientes(), ordenesParaAlbaran()]);
  const ordenInicial = Number(primero(params.orden)) || undefined;

  return (
    <>
      <form className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_9.5rem_9.5rem_1.3fr_auto] lg:items-end">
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
          Desde
          <input type="date" name="desde" defaultValue={f.desde} className={entrada} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Hasta
          <input type="date" name="hasta" defaultValue={f.hasta} className={entrada} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Participantes
          <input type="search" name="q" defaultValue={f.q} placeholder="Transportista, destinatario, mercancía…" className={entrada} />
        </label>
        <div className="flex gap-2">
          <button type="submit" className={boton.oscuro}>
            Filtrar
          </button>
          <Link href="/gestion/albaranes" className="self-center px-2 text-sm font-semibold hover:text-marca">
            Limpiar
          </Link>
        </div>
      </form>

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
        <div>
          {albaranes.length === 0 ? (
            <Vacio>No hay albaranes con estos filtros.</Vacio>
          ) : (
            <div className="overflow-x-auto rounded-tarjeta border border-borde bg-white">
              <table className="w-full min-w-[40rem] text-sm">
                <thead className="bg-fondo-alt text-left text-gris">
                  <tr>
                    {["Número", "Fecha", "Orden de carga", "Cliente y participantes", ""].map((h, i) => (
                      <th key={i} scope="col" className="px-4 py-3 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde">
                  {albaranes.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-4 font-semibold whitespace-nowrap">{codigoAlbaran(a.id, a.creadoEn)}</td>
                      <td className="px-4 py-4">{fecha(a.fecha)}</td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {a.ordenId && a.ordenCreadoEn ? (
                          <Link href={`/gestion/ordenes/${a.ordenId}`} className="hover:text-marca">
                            {codigoOrden(a.ordenId, a.ordenCreadoEn)}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-semibold">{a.cliente}</p>
                        <p className="text-tinta-suave">{a.participantes ?? [a.transportista, a.destinatario].filter(Boolean).join(" · ")}</p>
                      </td>
                      <td className="px-4 py-4">
                        <a href={`/documentos/albaranes/${a.id}`} target="_blank" rel="noopener" className="flex items-center gap-1.5 font-semibold whitespace-nowrap hover:text-marca">
                          {a.escaneado ? "Escaneado" : "PDF"}
                          <Icono nombre="descarga" className="size-4" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-4 text-sm text-tinta-suave">
            {albaranes.length} {albaranes.length === 1 ? "albarán" : "albaranes"} en el periodo. Cada albarán aparece también en el área del cliente si tiene cuenta.
          </p>
        </div>
        <Tarjeta id="registrar">
          <TituloTarjeta icono="subir">Registrar albarán</TituloTarjeta>
          <FormularioAlbaran ordenes={ordenes} ordenInicial={ordenInicial} hoy={fechaInput(new Date())} />
        </Tarjeta>
      </div>
    </>
  );
}
