import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EnviarOrden, FormularioOrden } from "@/components/formulario-orden";
import { Aviso, Cargando, Migas, Tarjeta, TituloTarjeta } from "@/components/ui";
import { diaMesHora, fecha, fechaHora, fechaHoraInput } from "@/lib/formato";
import { ordenCompleta } from "@/modules/documentos/consultas";
import { codigoOrden, codigoPorte } from "@/modules/portes/codigos";
import { listaTransportistas } from "@/modules/portes/consultas";
import { exigirEmpleado } from "@/modules/usuarios/sesion";

/** G2 «Orden de carga» — CU-008 / CU-016, RQF-009. */
export default function Orden({ params, searchParams }: PageProps<"/gestion/ordenes/[id]">) {
  return (
    <Suspense fallback={<Cargando texto="Cargando la orden…" />}>
      <Contenido params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const importe = (v: string | null) => (v === null ? "" : Number(v).toFixed(2).replace(".", ","));

async function Contenido({
  params,
  searchParams,
}: {
  params: PageProps<"/gestion/ordenes/[id]">["params"];
  searchParams: PageProps<"/gestion/ordenes/[id]">["searchParams"];
}) {
  const { id } = await params;
  await exigirEmpleado(`/gestion/ordenes/${id}`);
  const ordenId = Number(id);
  const [o, transportistas, sp] = await Promise.all([Number.isInteger(ordenId) ? ordenCompleta(ordenId) : null, listaTransportistas(), searchParams]);
  if (!o) notFound();
  const codigo = codigoOrden(o.orden.id, o.orden.creadoEn);
  const porte = codigoPorte(o.porte.id, o.porte.creadoEn);
  const adicionales = Object.entries((o.orden.datosAdicionales ?? {}) as Record<string, unknown>)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join("\n");

  return (
    <>
      <Migas pasos={[{ texto: "Órdenes de carga", href: "/gestion/ordenes" }, { texto: codigo }]} />
      <h1 className="mb-6 text-3xl font-bold sm:text-4xl">Orden de carga {codigo}</h1>
      {sp.creada ? (
        <Aviso tipo="exito" className="mb-6">
          Porte {porte} creado en estado Pendiente. El cliente ya tiene el acuse de recibo. Completa el transportista y envíale la orden.
        </Aviso>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
        <div className="space-y-6">
          <FormularioOrden
            transportistas={transportistas}
            inicial={{
              ordenId: o.orden.id,
              codigo,
              emitida: fecha(o.orden.creadoEn),
              porte: { id: o.porte.id, texto: `${porte} · ${o.orden.origen} → ${o.orden.destino}` },
              cliente: { nombre: o.cliente.nombre, conCuenta: Boolean(o.cliente.usuarioId) },
              tipoServicio: o.orden.tipoServicio,
              transportistaId: o.orden.transportistaId ? String(o.orden.transportistaId) : "",
              fechaTransporte: fechaHoraInput(o.orden.fechaTransporte),
              fechaEntrega: fechaHoraInput(o.orden.fechaEntrega),
              origen: o.orden.origen,
              destino: o.orden.destino,
              mercancia: o.orden.mercancia ?? "",
              observaciones: o.orden.observaciones ?? "",
              chofer: o.orden.chofer ?? "",
              matriculaTractora: o.orden.matriculaTractora ?? "",
              matriculaRemolque: o.orden.matriculaRemolque ?? "",
              precioCliente: importe(o.orden.precioCliente),
              precioTransportista: importe(o.orden.precioTransportista),
              datosAdicionales: adicionales,
            }}
          />
          <EnviarOrden
            ordenId={o.orden.id}
            conTransportista={Boolean(o.transportista)}
            enviadaEn={o.orden.enviadaTransportistaEn ? fechaHora(o.orden.enviadaTransportistaEn) : null}
          />
        </div>

        <Tarjeta className="lg:sticky lg:top-4">
          <TituloTarjeta icono="documento">Vista previa del PDF</TituloTarjeta>
          <div className="rounded border border-borde p-5 text-xs shadow-inner">
            <div className="flex items-center gap-3">
              <Image src="/img/logo.png" alt="" width={36} height={36} className="size-9" />
              <div>
                <p className="font-display text-sm font-bold">GRUPO GAMETRANS</p>
                <p className="text-gris">Operador logístico · Sevilla</p>
              </div>
            </div>
            <p className="mt-4 font-semibold">{codigo}</p>
            <p className="mt-3 border-t border-borde pt-3 font-display text-base font-bold">ORDEN DE CARGA</p>
            <dl className="mt-2 space-y-1.5">
              {(
                [
                  ["Fecha", fecha(o.orden.creadoEn)],
                  ["Transportista", o.transportista?.nombre ?? "Pendiente"],
                  ["Cargador", o.cliente.nombre],
                  ["Recogida", `${o.orden.origen}, ${diaMesHora(o.orden.fechaTransporte)}`],
                  ["Entrega", `${o.orden.destino}${o.orden.fechaEntrega ? `, ${diaMesHora(o.orden.fechaEntrega)}` : ""}`],
                  ["Mercancía", o.orden.mercancia ?? "—"],
                  ["Chófer", o.orden.chofer ?? "—"],
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-gris">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            {o.orden.observaciones ? <p className="mt-3 border-t border-borde pt-3 text-tinta-suave">Observaciones: {o.orden.observaciones}</p> : null}
            <div className="mt-8 flex justify-between text-gris">
              <span>Firma transportista</span>
              <span>Sello Grupo Gametrans</span>
            </div>
          </div>
          <p className="mt-3 text-xs text-gris">Muestra los datos guardados. Guarda para actualizarla.</p>
        </Tarjeta>
      </div>
    </>
  );
}
