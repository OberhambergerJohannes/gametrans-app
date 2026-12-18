import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EliminarPorte } from "@/components/formularios-portes";
import { Icono } from "@/components/iconos";
import { Aviso, boton, Cargando, cx, entrada, InsigniaEstado, Pestanas, selector, Vacio } from "@/components/ui";
import { diaMes } from "@/lib/formato";
import { conParams, primero } from "@/lib/url";
import { codigoPorte, ETIQUETA_ESTADO, ETIQUETA_SERVICIO, TRANSICIONES } from "@/modules/portes/codigos";
import { leerFiltros, listaClientes, POR_PAGINA, portesGestion, recuentoEstados } from "@/modules/portes/consultas";
import { exigirEmpleado } from "@/modules/usuarios/sesion";

export const metadata: Metadata = { title: "Portes" };

/** G1 «Portes» — CU-003: every porte, from the web and from phone calls, with filters (RQG-011). */
export default function Portes({ searchParams }: PageProps<"/gestion/portes">) {
  return (
    <Suspense fallback={<Cargando texto="Cargando portes…" />}>
      <Listado searchParams={searchParams} />
    </Suspense>
  );
}

const PESTANAS = [
  { texto: "Pendientes", estado: "PENDIENTE" },
  { texto: "En progreso", estado: "EN_PROGRESO" },
  { texto: "Incidentados", estado: "INCIDENTADO" },
  { texto: "Completados", estado: "COMPLETADO" },
  { texto: "Todos", estado: "TODOS" },
] as const;

async function Listado({ searchParams }: { searchParams: PageProps<"/gestion/portes">["searchParams"] }) {
  await exigirEmpleado();
  const params = await searchParams;
  // Default tab: requests waiting for review. «TODOS» removes the state filter.
  const estadoParam = primero(params.estado) || "PENDIENTE";
  const filtros = leerFiltros({ ...params, estado: estadoParam === "TODOS" ? undefined : estadoParam });
  const [{ filas, total }, cuentas, clientes] = await Promise.all([portesGestion(filtros), recuentoEstados(), listaClientes()]);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const actuales = { ...params, estado: estadoParam };
  const exportar = conParams("/gestion/exportar-meribia", actuales, {});
  const mensajes = [
    ["eliminado", "se ha eliminado y se ha avisado al cliente."],
    ["aceptado", "se ha aceptado y el cliente ya tiene el correo."],
    ["rechazado", "se ha rechazado y se ha enviado el motivo al cliente."],
  ] as const;

  return (
    <>
      <h1 className="text-3xl font-bold sm:text-4xl">Portes</h1>
      <div className="mt-3 mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-tinta-suave">Todos los portes de clientes y de llamadas</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/gestion/ordenes/nueva" className={boton.neutro}>
            <Icono nombre="mas" className="size-4" />
            Nueva solicitud por teléfono
          </Link>
          <a href={exportar} className={cx(boton.secundario, "border-2")} download>
            <Icono nombre="descarga" className="size-4" />
            Exportar a Meribia
          </a>
        </div>
      </div>

      {mensajes.map(([k, texto]) =>
        params[k] ? (
          <Aviso key={k} tipo="exito" className="mb-4">
            La solicitud {primero(params[k])} {texto}
          </Aviso>
        ) : null,
      )}

      <Pestanas
        pestanas={PESTANAS.map((p) => ({
          texto: p.texto,
          href: conParams("/gestion/portes", actuales, { estado: p.estado }),
          cuenta: p.estado === "TODOS" ? cuentas.TODOS : cuentas[p.estado],
          activa: estadoParam === p.estado,
        }))}
      />

      <form className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_10rem_10rem_12rem_auto] lg:items-end">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Cliente
          <select name="cliente" defaultValue={filtros.clienteId ?? ""} className={selector}>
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
          <input type="date" name="desde" defaultValue={filtros.desde} className={entrada} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Hasta
          <input type="date" name="hasta" defaultValue={filtros.hasta} className={entrada} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Estado
          <select name="estado" defaultValue={estadoParam} className={selector}>
            <option value="TODOS">Todos los estados</option>
            {Object.entries(ETIQUETA_ESTADO).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          {filtros.q ? <input type="hidden" name="q" value={filtros.q} /> : null}
          <button type="submit" className={boton.oscuro}>
            Filtrar
          </button>
          <Link href="/gestion/portes" className="self-center px-2 text-sm font-semibold hover:text-marca">
            Limpiar filtros
          </Link>
        </div>
      </form>
      {filtros.q ? (
        <p className="mb-3 text-sm text-tinta-suave">
          Resultados para «{filtros.q}» ·{" "}
          <Link href={conParams("/gestion/portes", actuales, { q: undefined })} className="font-semibold text-marca">
            quitar búsqueda
          </Link>
        </p>
      ) : null}

      {filas.length === 0 ? (
        <Vacio>No hay portes con estos filtros.</Vacio>
      ) : (
        <div className="overflow-x-auto rounded-tarjeta border border-borde bg-white">
          <table className="w-full min-w-[60rem] text-sm">
            <thead className="bg-fondo-alt text-left text-gris">
              <tr>
                {["Número", "Cliente", "Ruta", "Tipo", "Recogida", "Estado", "Acciones"].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {filas.map((p) => {
                const codigo = codigoPorte(p.id, p.creadoEn);
                const pendiente = p.estado === "PENDIENTE";
                return (
                  <tr key={p.id} className={cx(p.estado === "INCIDENTADO" && "bg-marca-suave/60")}>
                    <td className="px-4 py-3.5 font-semibold whitespace-nowrap">{codigo}</td>
                    <td className="px-4 py-3.5">{p.clientes}</td>
                    <td className="px-4 py-3.5">
                      {p.origen} → {p.destino}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">{ETIQUETA_SERVICIO[p.tipoServicio]}</td>
                    <td className="px-4 py-3.5">{diaMes(p.fechaTransporte)}</td>
                    <td className="px-4 py-3.5">
                      <InsigniaEstado estado={p.estado} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <Link href={`/gestion/portes/${p.id}`} className={cx(pendiente ? boton.primario : boton.secundario, "py-1.5")}>
                          {pendiente ? "Revisar" : "Abrir"}
                        </Link>
                        {TRANSICIONES[p.estado].includes("CANCELADO") ? <EliminarPorte porteId={p.id} codigo={codigo} compacto /> : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-tinta-suave">
        <p>
          {total} {total === 1 ? "porte" : "portes"}
          {estadoParam !== "TODOS" && estadoParam in ETIQUETA_ESTADO ? ` ${ETIQUETA_ESTADO[estadoParam as keyof typeof ETIQUETA_ESTADO].toLowerCase()}${total === 1 ? "" : "s"}` : ""}
        </p>
        {paginas > 1 ? (
          <nav aria-label="Páginas" className="flex items-center gap-2">
            {filtros.pagina > 1 ? (
              <Link href={conParams("/gestion/portes", actuales, { pagina: String(filtros.pagina - 1) })} className={cx(boton.neutro, "py-1.5")}>
                Anterior
              </Link>
            ) : null}
            <span>
              Página {filtros.pagina} de {paginas}
            </span>
            {filtros.pagina < paginas ? (
              <Link href={conParams("/gestion/portes", actuales, { pagina: String(filtros.pagina + 1) })} className={cx(boton.neutro, "py-1.5")}>
                Siguiente
              </Link>
            ) : null}
          </nav>
        ) : null}
        <p>La exportación a Meribia incluye todos los portes del filtro actual.</p>
      </div>
    </>
  );
}
