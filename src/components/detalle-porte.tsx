import Link from "next/link";
import { diaMesHora, enlaceTelefono, enlaceWhatsapp, fecha, fechaHora } from "@/lib/formato";
import { obtenerContenidos } from "@/modules/contenidos/contenidos";
import { codigoAlbaran, codigoOrden, codigoPorte, ETIQUETA_ESTADO, ETIQUETA_SERVICIO, type EstadoPorte } from "@/modules/portes/codigos";
import type { detallePorteCliente, historialPorte } from "@/modules/portes/consultas";
import { Icono } from "./iconos";
import { Aviso, boton, cx, Estrellas, ListaDatos, Tarjeta, TituloTarjeta } from "./ui";

export type DetalleCliente = NonNullable<Awaited<ReturnType<typeof detallePorteCliente>>>;
type Historial = Awaited<ReturnType<typeof historialPorte>>;

/** Incident notice (RQF-003): current incident, or one the porte had in the past. */
export function AvisoIncidencia({ estado, tuvoIncidencia, historial }: { estado: EstadoPorte; tuvoIncidencia: boolean; historial: Historial }) {
  if (estado === "INCIDENTADO") {
    const ultimo = historial.find((h) => h.estado === "INCIDENTADO");
    return (
      <Aviso tipo="incidencia" className="flex gap-2">
        <Icono nombre="alerta" className="mt-0.5 size-4 shrink-0" />
        <span>
          <strong>Incidencia en este porte.</strong> {ultimo?.comentario ?? "Consulta el último comentario de Gametrans en el historial."}
        </span>
      </Aviso>
    );
  }
  if (tuvoIncidencia) {
    return (
      <Aviso tipo="info" className="flex gap-2">
        <Icono nombre="alerta" className="mt-0.5 size-4 shrink-0" />
        <span>Este porte tuvo una incidencia, ya resuelta. Los detalles están en el historial.</span>
      </Aviso>
    );
  }
  return null;
}

/**
 * RQI-006: state history, oldest first, with date, Gametrans' comment and who
 * made the change. The next expected step is shown greyed out (C5).
 */
/** `conAutor`: staff see who made each change; clients see it as coming from Gametrans. */
export function Historial({ historial, estado, conAutor = true }: { historial: Historial; estado: EstadoPorte; conAutor?: boolean }) {
  const pasos = [...historial].reverse();
  const siguiente: EstadoPorte | null =
    estado === "PENDIENTE" ? "EN_PROGRESO" : estado === "EN_PROGRESO" || estado === "INCIDENTADO" ? "COMPLETADO" : null;
  return (
    <ol className="space-y-0">
      {pasos.map((h, i) => {
        const rojo = h.estado === "INCIDENTADO" || h.estado === "CANCELADO";
        const ultimo = i === pasos.length - 1 && !siguiente;
        return (
          <li key={h.id} className="relative flex gap-4 pb-5">
            {!ultimo ? <span className="absolute top-4 left-[7px] h-full w-px bg-borde" aria-hidden /> : null}
            <span className={cx("relative mt-1 block size-4 shrink-0 rounded-full", rojo ? "bg-marca" : "bg-green-600")} aria-hidden />
            <div className="text-sm">
              <p>
                <span className="font-semibold text-base">{ETIQUETA_ESTADO[h.estado]}</span>
                <time className="ml-2 text-gris" dateTime={new Date(h.fecha).toISOString()} title={fechaHora(h.fecha)}>
                  {diaMesHora(h.fecha)}
                </time>
              </p>
              {h.comentario ? <p className="mt-1 text-tinta-suave">{h.comentario}</p> : null}
              {conAutor && h.autor ? <p className="mt-0.5 text-gris">{h.autor}</p> : null}
            </div>
          </li>
        );
      })}
      {siguiente ? (
        <li className="flex gap-4">
          <span className="mt-1 block size-4 shrink-0 rounded-full border-2 border-borde bg-white" aria-hidden />
          <p className="text-base font-semibold text-gris">
            {ETIQUETA_ESTADO[siguiente]} <span className="sr-only">(pendiente)</span>
          </p>
        </li>
      ) : null}
    </ol>
  );
}

/** One downloadable document row (orden de carga, albarán). */
export function FilaDocumento({
  icono = "documento",
  titulo,
  detalle,
  href,
  accion,
}: {
  icono?: "documento" | "lista";
  titulo: string;
  detalle: string;
  href?: string;
  accion?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 rounded-tarjeta border border-borde p-4">
      <span className={cx("grid size-10 shrink-0 place-items-center rounded-full", href ? "bg-marca-suave text-marca" : "bg-fondo-alt text-gris")}>
        <Icono nombre={icono} className="size-5" />
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">{titulo}</p>
        <p className="text-gris">{detalle}</p>
      </div>
      {accion ??
        (href ? (
          <a href={href} target="_blank" rel="noopener" className="flex items-center gap-1.5 text-sm font-semibold hover:text-marca">
            <Icono nombre="descarga" className="size-4" />
            PDF
          </a>
        ) : null)}
    </div>
  );
}

export function DocumentosCliente({ d }: { d: DetalleCliente }) {
  return (
    <div className="space-y-3">
      <FilaDocumento
        titulo={`Orden de carga ${codigoOrden(d.orden.id, d.orden.creadoEn)}`}
        detalle={`Emitida el ${fecha(d.orden.creadoEn)}`}
        href={`/documentos/ordenes/${d.orden.id}`}
      />
      {d.albaran ? (
        <FilaDocumento
          icono="lista"
          titulo={`Albarán ${codigoAlbaran(d.albaran.id, d.albaran.creadoEn)}`}
          detalle={`Entrega del ${fecha(d.albaran.fecha)}`}
          href={`/documentos/albaranes/${d.albaran.id}`}
        />
      ) : (
        <p className="text-sm text-gris">El albarán aparecerá aquí cuando se entregue la mercancía.</p>
      )}
    </div>
  );
}

export function ResumenCliente({ d }: { d: DetalleCliente }) {
  return (
    <ListaDatos
      filas={[
        ["Tipo de servicio", ETIQUETA_SERVICIO[d.orden.tipoServicio]],
        ["Origen", d.orden.origen],
        ["Destino", d.orden.destino],
        ["Mercancía", d.orden.mercancia ?? "—"],
        ["Recogida", fechaHora(d.orden.fechaTransporte)],
        ["Entrega prevista", d.orden.fechaEntrega ? fechaHora(d.orden.fechaEntrega) : "Por confirmar"],
      ]}
    />
  );
}

export async function ContactoGametrans() {
  const { contacto } = await obtenerContenidos();
  return (
    <Tarjeta>
      <TituloTarjeta icono="telefono">¿Alguna duda con este porte?</TituloTarjeta>
      <p className="text-sm text-tinta-suave">Llama a Tráfico o escríbenos por WhatsApp indicando el número del porte.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={enlaceTelefono(contacto.telefonos[0])} className={boton.neutro}>
          <Icono nombre="telefono" className="size-4 text-marca" />
          {contacto.telefonos[0]}
        </a>
        <a href={enlaceWhatsapp(contacto.whatsapp)} className={boton.whatsapp}>
          <Icono nombre="whatsapp" className="size-4" />
          WhatsApp
        </a>
      </div>
    </Tarjeta>
  );
}

/** «Valorar servicio» (C5 → E1b) only for a completed porte not yet rated (REGN-011). */
export function Valoracion({ d }: { d: DetalleCliente }) {
  if (d.encuesta) {
    return (
      <p className="flex items-center gap-2 text-sm">
        Tu valoración: <Estrellas valor={d.encuesta.valoracion} /> <span className="text-gris">· ¡Gracias!</span>
      </p>
    );
  }
  if (d.porte.estadoActual !== "COMPLETADO") return null;
  return (
    <Link href={`/mis-portes/${d.porte.id}/valorar`} className={boton.primario}>
      <Icono nombre="estrella" className="size-4" />
      Valorar servicio
    </Link>
  );
}

export const codigoDe = (d: { porte: { id: number; creadoEn: Date } }) => codigoPorte(d.porte.id, d.porte.creadoEn);
