import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormularioEncuestaPersonal } from "@/components/formulario-encuesta-personal";
import { Icono } from "@/components/iconos";
import { boton, Cargando, Cifra, cx, entrada, selector, Tarjeta, TituloTarjeta, Vacio } from "@/components/ui";
import { diaMes } from "@/lib/formato";
import { conParams } from "@/lib/url";
import { encuestasSinResponder, estadisticasEncuestas, leerFiltrosEncuestas } from "@/modules/encuestas/consultas";
import { codigoPorte, ETIQUETA_SERVICIO } from "@/modules/portes/codigos";
import { listaClientes } from "@/modules/portes/consultas";
import { exigirEmpleado } from "@/modules/usuarios/sesion";

export const metadata: Metadata = { title: "Encuestas de satisfacción" };

const coma = (n: number) => n.toFixed(1).replace(".", ",");

function EstrellasRojas({ valor }: { valor: number }) {
  return (
    <span className="flex gap-0.5" aria-label={`${valor} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icono key={n} nombre="estrella" className={cx("size-5", n <= valor ? "fill-marca text-marca" : "text-gray-300")} />
      ))}
    </span>
  );
}

/** G4 «Encuestas de satisfacción» — CU-020 / CU-021 (RQF-008, RQG-026). */
export default function Encuestas({ searchParams }: PageProps<"/gestion/encuestas">) {
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold sm:text-4xl">Encuestas de satisfacción</h1>
      <Suspense fallback={<Cargando />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/gestion/encuestas">["searchParams"] }) {
  await exigirEmpleado("/gestion/encuestas");
  const params = await searchParams;
  const f = leerFiltrosEncuestas(params);
  const [e, clientes, sinResponder] = await Promise.all([estadisticasEncuestas(f), listaClientes(), encuestasSinResponder()]);

  return (
    <>
      <form className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-[9.5rem_9.5rem_1fr_12rem_auto] lg:items-end">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Desde
          <input type="date" name="desde" defaultValue={f.desde} className={entrada} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Hasta
          <input type="date" name="hasta" defaultValue={f.hasta} className={entrada} />
        </label>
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
          Tipo de servicio
          <select name="servicio" defaultValue={f.tipoServicio ?? ""} className={selector}>
            <option value="">Todos</option>
            {Object.entries(ETIQUETA_SERVICIO).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button type="submit" className={boton.oscuro}>
            Filtrar
          </button>
          <Link href="/gestion/encuestas" className="self-center px-2 text-sm font-semibold hover:text-marca">
            Limpiar
          </Link>
        </div>
      </form>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Cifra
          titulo="Encuestas respondidas"
          valor={e.total}
          detalle={`de ${e.posibles} ${e.posibles === 1 ? "porte completado" : "portes completados"}${e.tasaRespuesta !== null ? ` (${Math.round(e.tasaRespuesta * 100)} %)` : ""}`}
        />
        <Cifra titulo="Valoración media" valor={e.media === null ? "—" : coma(e.media)} detalle="sobre 5" />
        <Cifra titulo="Anotadas por el personal" valor={e.anotadas} detalle="por teléfono o en persona" />
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {e.porServicio.map((s) => (
          <div key={s.tipo} className="flex items-center justify-between rounded-tarjeta border border-borde bg-white px-5 py-3 text-sm">
            <span className="text-tinta-suave">{ETIQUETA_SERVICIO[s.tipo]}</span>
            <span className="font-semibold">
              {s.media === null ? "—" : `${coma(s.media)} / 5`} <span className="font-normal text-gris">· {s.total}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">Respuestas</h2>
        <a href={conParams("/gestion/encuestas/informe", params, {})} target="_blank" rel="noopener" className={boton.secundario}>
          <Icono nombre="descarga" className="size-4" />
          Informe para dirección (PDF)
        </a>
      </div>
      {e.comentarios.length === 0 ? (
        <Vacio>No hay encuestas con estos filtros.</Vacio>
      ) : (
        <div className="overflow-x-auto rounded-tarjeta border border-borde bg-white">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="bg-fondo-alt text-left text-gris">
              <tr>
                {["Fecha", "Cliente, porte y comentario", "Tipo", "Valoración"].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {e.comentarios.slice(0, 100).map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-4 align-top">{diaMes(c.fecha)}</td>
                  <td className="px-4 py-4">
                    <p className="font-semibold">
                      {c.cliente} ·{" "}
                      <Link href={`/gestion/portes/${c.porteId}`} className="hover:text-marca">
                        {codigoPorte(c.porteId, c.porteCreadoEn)}
                      </Link>
                      {c.anotadaPorPersonal ? <span className="ml-2 text-xs font-normal text-gris">(anotada por el personal)</span> : null}
                    </p>
                    {c.comentario ? <p className="mt-0.5 max-w-xl text-tinta-suave">«{c.comentario}»</p> : null}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">{ETIQUETA_SERVICIO[c.tipoServicio]}</td>
                  <td className="px-4 py-4">
                    <EstrellasRojas valor={c.valoracion} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {e.comentarios.length > 100 ? <p className="mt-2 text-sm text-gris">Se muestran las 100 más recientes; el informe PDF las incluye todas.</p> : null}

      <Tarjeta className="mt-8">
        <TituloTarjeta icono="telefono">Anotar una encuesta recibida por teléfono</TituloTarjeta>
        <FormularioEncuestaPersonal opciones={sinResponder} />
      </Tarjeta>
    </>
  );
}
