import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ETIQUETA_ESTADO, type EstadoPorte } from "@/modules/portes/codigos";
import { Icono, type NombreIcono } from "./iconos";

/** Small presentational building blocks shared by every screen (styles from the Penpot prototype). */

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const boton = {
  primario:
    "inline-flex items-center justify-center gap-2 rounded-boton bg-marca px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-marca-hover disabled:cursor-not-allowed disabled:opacity-60",
  secundario:
    "inline-flex items-center justify-center gap-2 rounded-boton border border-marca bg-white px-4 py-2.5 text-sm font-semibold text-marca transition hover:bg-marca-suave disabled:opacity-60",
  neutro:
    "inline-flex items-center justify-center gap-2 rounded-boton border border-borde bg-white px-4 py-2.5 text-sm font-semibold text-tinta transition hover:bg-fondo-alt disabled:opacity-60",
  oscuro:
    "inline-flex items-center justify-center gap-2 rounded-boton bg-tinta-suave px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-tinta disabled:opacity-60",
  whatsapp:
    "inline-flex items-center justify-center gap-2 rounded-boton bg-whatsapp px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90",
} as const;

export const entrada =
  "w-full rounded-boton border border-borde bg-fondo-alt px-3 py-2.5 text-sm text-tinta placeholder:text-gris focus:border-marca focus:bg-white focus:outline-none focus:ring-2 focus:ring-marca/20 aria-[invalid=true]:border-marca aria-[invalid=true]:bg-marca-suave";

export function Tarjeta({ className, children, ...rest }: ComponentProps<"section">) {
  return (
    <section className={cx("rounded-tarjeta border border-borde bg-white p-5 shadow-sm", className)} {...rest}>
      {children}
    </section>
  );
}

export function Campo({
  etiqueta,
  nombre,
  error,
  ayuda,
  className,
  children,
}: {
  etiqueta: string;
  nombre: string;
  error?: string;
  ayuda?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx("flex flex-col gap-1", className)}>
      <label htmlFor={nombre} className="text-xs font-medium text-gris">
        {etiqueta}
      </label>
      {children}
      {error ? (
        <p id={`${nombre}-error`} className="text-xs font-medium text-marca">
          {error}
        </p>
      ) : ayuda ? (
        <p className="text-xs text-gris">{ayuda}</p>
      ) : null}
    </div>
  );
}

/** Text input wired to a form state: name, id, default value and error state in one place. */
export function Entrada({
  nombre,
  id,
  errores,
  valores,
  inicial,
  className,
  ...rest
}: Omit<ComponentProps<"input">, "name" | "defaultValue"> & {
  nombre: string;
  errores?: Record<string, string>;
  valores?: Record<string, string>;
  inicial?: string | number | null;
}) {
  const error = errores?.[nombre];
  return (
    <input
      id={id ?? nombre}
      name={nombre}
      defaultValue={valores?.[nombre] ?? (inicial === null || inicial === undefined ? undefined : String(inicial))}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id ?? nombre}-error` : undefined}
      className={cx(entrada, className)}
      {...rest}
    />
  );
}

export function AreaTexto({
  nombre,
  id,
  errores,
  valores,
  inicial,
  className,
  ...rest
}: Omit<ComponentProps<"textarea">, "name" | "defaultValue"> & {
  nombre: string;
  errores?: Record<string, string>;
  valores?: Record<string, string>;
  inicial?: string | null;
}) {
  const error = errores?.[nombre];
  return (
    <textarea
      id={id ?? nombre}
      name={nombre}
      defaultValue={valores?.[nombre] ?? inicial ?? undefined}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id ?? nombre}-error` : undefined}
      className={cx(entrada, "min-h-24", className)}
      {...rest}
    />
  );
}

/** State pills as in the Penpot mockups: soft background, coloured dot and text. */
const COLOR_ESTADO: Record<EstadoPorte, string> = {
  PENDIENTE: "bg-blue-50 text-blue-700",
  EN_PROGRESO: "bg-amber-50 text-amber-800",
  INCIDENTADO: "bg-marca-suave text-marca-hover",
  COMPLETADO: "bg-gray-100 text-gray-700",
  CANCELADO: "bg-gray-100 text-gray-500 line-through decoration-1",
};

const COLOR_PUNTO: Record<EstadoPorte, string> = {
  PENDIENTE: "bg-blue-600",
  EN_PROGRESO: "bg-green-600",
  INCIDENTADO: "bg-marca",
  COMPLETADO: "bg-green-600",
  CANCELADO: "bg-gray-500",
};

const PUNTO_INSIGNIA: Record<EstadoPorte, string> = {
  PENDIENTE: "bg-blue-600",
  EN_PROGRESO: "bg-amber-600",
  INCIDENTADO: "bg-marca",
  COMPLETADO: "bg-gray-500",
  CANCELADO: "bg-gray-400",
};

export function InsigniaEstado({ estado, className }: { estado: EstadoPorte; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        COLOR_ESTADO[estado],
        className,
      )}
    >
      <span className={cx("size-1.5 rounded-full", PUNTO_INSIGNIA[estado])} aria-hidden />
      {ETIQUETA_ESTADO[estado]}
    </span>
  );
}

export function PuntoEstado({ estado }: { estado: EstadoPorte }) {
  return <span className={cx("mt-1.5 block size-3 shrink-0 rounded-full", COLOR_PUNTO[estado])} aria-hidden />;
}

export function Aviso({
  tipo = "error",
  children,
  className,
}: {
  tipo?: "error" | "exito" | "info" | "incidencia";
  children: ReactNode;
  className?: string;
}) {
  const estilos = {
    error: "border-marca/40 bg-marca-suave text-marca-hover",
    exito: "border-green-300 bg-green-50 text-green-800",
    info: "border-blue-200 bg-blue-50 text-blue-900",
    incidencia: "border-orange-300 bg-orange-50 text-orange-900",
  }[tipo];
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={cx("rounded-boton border px-4 py-3 text-sm", estilos, className)}>
      {children}
    </div>
  );
}

export function Estrellas({ valor, className }: { valor: number; className?: string }) {
  const redondeado = Math.round(valor);
  return (
    <span className={cx("text-amber-500", className)} aria-label={`${valor.toFixed(1)} de 5`}>
      {"★★★★★".slice(0, redondeado)}
      <span className="text-gray-300">{"★★★★★".slice(redondeado)}</span>
    </span>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="flex items-center gap-3 p-6 text-sm text-gris" role="status">
      <span className="size-4 animate-spin rounded-full border-2 border-borde border-t-marca" aria-hidden />
      {texto}
    </div>
  );
}

export function TituloPagina({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{titulo}</h1>
        {subtitulo ? <p className="mt-1 text-sm text-gris">{subtitulo}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}

/** «Mis portes / GT-2026-0418» */
export function Migas({ pasos }: { pasos: { texto: string; href?: string }[] }) {
  return (
    <nav aria-label="Migas de pan" className="mb-3 text-sm text-gris">
      <ol className="flex flex-wrap items-center gap-1.5">
        {pasos.map((p, i) => (
          <li key={p.texto} className="flex items-center gap-1.5">
            {i > 0 ? <span aria-hidden>/</span> : null}
            {p.href ? (
              <Link href={p.href} className="hover:text-marca">
                {p.texto}
              </Link>
            ) : (
              <span className="font-semibold text-tinta" aria-current="page">
                {p.texto}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Card heading with the red line icon used throughout the mockups. */
export function TituloTarjeta({ icono, children, extra }: { icono: NombreIcono; children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <h2 className="flex items-center gap-2.5 font-display text-lg font-semibold">
        <Icono nombre={icono} className="size-5 shrink-0 text-marca" />
        {children}
      </h2>
      {extra}
    </div>
  );
}

/** Label / value rows («Tipo de servicio ··· Carga completa»). */
export function ListaDatos({ filas, className }: { filas: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={cx("space-y-2.5 text-sm", className)}>
      {filas.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4">
          <dt className="text-gris">{k}</dt>
          <dd className="text-right font-semibold break-words">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Underlined tabs with counters (G1, C4). Each tab is a link that keeps the other filters. */
export function Pestanas({ pestanas }: { pestanas: { texto: string; href: string; cuenta?: number; activa: boolean }[] }) {
  return (
    <nav aria-label="Filtrar por estado" className="mb-6 flex gap-6 overflow-x-auto border-b border-borde sm:gap-8">
      {pestanas.map((p) => (
        <Link
          key={p.texto}
          href={p.href}
          aria-current={p.activa ? "page" : undefined}
          className={cx(
            "-mb-px flex shrink-0 items-center gap-2 border-b-2 pb-3 text-[15px] font-semibold",
            p.activa ? "border-marca text-marca" : "border-transparent text-tinta-suave hover:text-tinta",
          )}
        >
          {p.texto}
          {p.cuenta !== undefined ? (
            <span
              className={cx(
                "rounded-full px-2 py-0.5 text-xs font-bold",
                p.activa ? "bg-marca text-white" : "bg-gray-200 text-tinta-suave",
              )}
            >
              {p.cuenta}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

/** Number tile («En progreso · 4 · Salieron hoy»). */
export function Cifra({ titulo, valor, detalle }: { titulo: string; valor: ReactNode; detalle?: ReactNode }) {
  return (
    <div className="rounded-tarjeta border border-borde bg-white p-5">
      <p className="text-sm text-tinta-suave">{titulo}</p>
      <p className="mt-1 font-display text-4xl font-bold">{valor}</p>
      {detalle ? <p className="mt-1 text-sm text-tinta-suave">{detalle}</p> : null}
    </div>
  );
}

export const selector = cx(entrada, "appearance-none bg-white pr-9 bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' stroke='%231c1c1c' stroke-width='2' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")] bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat");

/** Empty table/list message. */
export function Vacio({ children }: { children: ReactNode }) {
  return <p className="rounded-tarjeta border border-dashed border-borde bg-white p-8 text-center text-sm text-gris">{children}</p>;
}
