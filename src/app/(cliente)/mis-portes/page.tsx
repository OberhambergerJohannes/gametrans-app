import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icono } from "@/components/iconos";
import { boton, Cargando, entrada, InsigniaEstado, Pestanas, selector, Vacio } from "@/components/ui";
import { diaMes, fecha } from "@/lib/formato";
import { conParams } from "@/lib/url";
import { codigoPorte, ETIQUETA_ESTADO, ETIQUETA_SERVICIO } from "@/modules/portes/codigos";
import { leerFiltros, portesDelCliente, recuentoEstados } from "@/modules/portes/consultas";
import { exigirCliente } from "@/modules/usuarios/sesion";

export const metadata: Metadata = { title: "Mis portes" };

/** C4 «Mis portes» — CU-002 / CU-010: the client's own portes with state, filters and documents. */
export default function MisPortes({ searchParams }: PageProps<"/mis-portes">) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold sm:text-4xl">Mis portes</h1>
        <Link href="/solicitar-porte" className={boton.primario}>
          <Icono nombre="paquete" className="size-4" />
          Solicitar porte
        </Link>
      </div>
      <Suspense fallback={<Cargando texto="Cargando tus portes…" />}>
        <Listado searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const PESTANAS = [
  { texto: "Todos", estado: undefined },
  { texto: "Pendientes", estado: "PENDIENTE" },
  { texto: "En progreso", estado: "EN_PROGRESO" },
  { texto: "Completados", estado: "COMPLETADO" },
] as const;

async function Listado({ searchParams }: { searchParams: PageProps<"/mis-portes">["searchParams"] }) {
  const [usuario, params] = await Promise.all([exigirCliente("/mis-portes"), searchParams]);
  const filtros = leerFiltros(params);
  const [portes, cuentas] = await Promise.all([portesDelCliente(usuario.clienteId, filtros), recuentoEstados(usuario.clienteId)]);
  const hayFiltros = Boolean(filtros.desde || filtros.hasta || filtros.q);

  return (
    <>
      <Pestanas
        pestanas={PESTANAS.map((p) => ({
          texto: p.texto,
          href: conParams("/mis-portes", params, { estado: p.estado }),
          cuenta: p.estado ? cuentas[p.estado] : cuentas.TODOS,
          activa: filtros.estado === p.estado,
        }))}
      />

      <form className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[11rem_11rem_14rem_1fr_auto] lg:items-end" role="search">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Desde
          <input type="date" name="desde" defaultValue={filtros.desde} className={entrada} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Hasta
          <input type="date" name="hasta" defaultValue={filtros.hasta} className={entrada} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Estado
          <select name="estado" defaultValue={filtros.estado ?? ""} className={selector}>
            <option value="">Todos los estados</option>
            {Object.entries(ETIQUETA_ESTADO).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Buscar
          <input type="search" name="q" defaultValue={filtros.q} placeholder="Número, origen o destino" className={entrada} />
        </label>
        <div className="flex gap-2">
          <button type="submit" className={boton.oscuro}>
            Filtrar
          </button>
          {hayFiltros || filtros.estado ? (
            <Link href="/mis-portes" className={boton.neutro}>
              Limpiar
            </Link>
          ) : null}
        </div>
      </form>

      {portes.length === 0 ? (
        <Vacio>
          {hayFiltros || filtros.estado ? (
            "No hay portes con estos filtros."
          ) : (
            <>
              Todavía no has solicitado ningún porte.{" "}
              <Link href="/solicitar-porte" className="font-semibold text-marca">
                Solicita el primero
              </Link>
              .
            </>
          )}
        </Vacio>
      ) : (
        <div className="overflow-x-auto rounded-tarjeta border border-borde bg-white">
          <table className="w-full min-w-[56rem] text-sm">
            <thead className="bg-fondo-alt text-left text-gris">
              <tr>
                {["Número", "Solicitado", "Ruta", "Tipo de servicio", "Recogida", "Entrega", "Estado", ""].map((h, i) => (
                  <th key={i} scope="col" className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {portes.map((p) => {
                const codigo = codigoPorte(p.id, p.creadoEn);
                return (
                  <tr key={p.id} className="hover:bg-fondo-alt/60">
                    <td className="px-4 py-3.5 font-semibold whitespace-nowrap">{codigo}</td>
                    <td className="px-4 py-3.5">{fecha(p.creadoEn)}</td>
                    <td className="px-4 py-3.5">
                      {p.origen} → {p.destino}
                    </td>
                    <td className="px-4 py-3.5">{ETIQUETA_SERVICIO[p.tipoServicio]}</td>
                    <td className="px-4 py-3.5">{diaMes(p.fechaTransporte)}</td>
                    <td className="px-4 py-3.5">{diaMes(p.fechaEntrega)}</td>
                    <td className="px-4 py-3.5">
                      <InsigniaEstado estado={p.estado} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-4 whitespace-nowrap">
                        {p.estado === "COMPLETADO" && !p.valorado ? (
                          <Link href={`/mis-portes/${p.id}/valorar`} className="flex items-center gap-1 font-semibold text-marca hover:underline">
                            <Icono nombre="estrella" className="size-4 fill-current" />
                            Valorar
                          </Link>
                        ) : null}
                        <Link href={`/mis-portes/${p.id}`} className="flex items-center gap-1 font-semibold hover:text-marca" aria-label={`Ver el porte ${codigo}`}>
                          Ver
                          <Icono nombre="flechaDer" className="size-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 flex items-center gap-2 text-sm text-gris">
        <Icono nombre="candado" className="size-4" />
        Solo se muestran los portes de tu cuenta. Los documentos de cada porte están en su detalle.
      </p>
    </>
  );
}
