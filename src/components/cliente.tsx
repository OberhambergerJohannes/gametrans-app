"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore, type ComponentProps, type ReactNode, type RefObject } from "react";
import { useFormStatus } from "react-dom";
import { boton, cx } from "./ui";

/** Submit button that disables itself and shows progress while the Server Action runs. */
export function BotonEnviar({
  children,
  pendiente = "Enviando…",
  variante = "primario",
  className,
  ...rest
}: ComponentProps<"button"> & { pendiente?: string; variante?: keyof typeof boton }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || rest.disabled} className={cx(boton[variante], className)} {...rest}>
      {pending ? pendiente : children}
    </button>
  );
}

/**
 * Key for a `<form>` driven by useActionState. React 19 resets an action form
 * after every submission, error results included: uncontrolled fields go back
 * to their default value, but controlled radios and selects keep showing React
 * state while the DOM (what gets submitted next) shows the initial option. A
 * new key per result remounts the form so the DOM is rebuilt from state and
 * from the `valores` the action echoes back.
 */
export function useClaveFormulario(estado: unknown): number {
  const [anterior, setAnterior] = useState(estado);
  const [clave, setClave] = useState(0);
  if (anterior !== estado) {
    setAnterior(estado);
    setClave(clave + 1);
  }
  return clave;
}

type PropsEnlace = {
  href: string;
  children: ReactNode;
  className: string;
  activa: string;
  exacto?: boolean;
};

/**
 * Navigation link that marks itself active for the current section. The path
 * is per-request data, so the plain link is the prerendered fallback (Cache Components).
 */
export function EnlaceNav(props: PropsEnlace) {
  return (
    <Suspense
      fallback={
        <Link href={props.href} className={props.className}>
          {props.children}
        </Link>
      }
    >
      <EnlaceNavActivo {...props} />
    </Suspense>
  );
}

function EnlaceNavActivo({
  href,
  children,
  className,
  activa,
  exacto = false,
}: PropsEnlace) {
  const ruta = usePathname();
  const seccion = useSyncExternalStore(suscribirSecciones, seccionVisible, () => null);
  const [base, ancla] = href.split("#");
  const enPagina = exacto ? ruta === base : ruta === base || ruta.startsWith(`${base}/`);
  // «/#servicios» is active while its section is in view; «/» only when no linked section is.
  const esActiva = ancla ? ruta === base && seccion === ancla : enPagina && (ruta !== "/" || seccion === null);
  return (
    <Link href={href} className={cx(className, esActiva && activa)} aria-current={esActiva ? "page" : undefined}>
      {children}
    </Link>
  );
}

/**
 * Confirmation dialog (G3c «Eliminar solicitud», G1 «Rechazar»). The trigger
 * opens a native <dialog>; the form inside is passed as children.
 */
export function Dialogo({
  boton: disparador,
  claseBoton,
  titulo,
  children,
}: {
  boton: ReactNode;
  claseBoton: string;
  titulo: string;
  children: ReactNode;
}) {
  return (
    <>
      <button
        type="button"
        className={claseBoton}
        onClick={(e) => (e.currentTarget.nextElementSibling as HTMLDialogElement | null)?.showModal()}
      >
        {disparador}
      </button>
      <dialog
        aria-label={titulo}
        className="m-auto w-[min(92vw,36rem)] rounded-tarjeta border border-borde p-0 shadow-xl backdrop:bg-black/40"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div className="p-6">{children}</div>
      </dialog>
    </>
  );
}

/** Closes the <dialog> this button sits in («Cancelar»). */
export function CerrarDialogo({ children, className }: { children: ReactNode; className: string }) {
  return (
    <button type="button" className={className} onClick={(e) => e.currentTarget.closest("dialog")?.close()}>
      {children}
    </button>
  );
}

/** Line just below the sticky header that decides which section is "current". */
const LINEA_SECCION = 120;

function suscribirSecciones(avisar: () => void) {
  window.addEventListener("scroll", avisar, { passive: true });
  window.addEventListener("resize", avisar);
  window.addEventListener("hashchange", avisar);
  return () => {
    window.removeEventListener("scroll", avisar);
    window.removeEventListener("resize", avisar);
    window.removeEventListener("hashchange", avisar);
  };
}

/** Id of the in-page section (one some «/#id» link points to) that crosses the line, or null. */
function seccionVisible(): string | null {
  const ids = new Set(Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href^="/#"]'), (a) => a.hash.slice(1)));
  for (const id of ids) {
    const r = document.getElementById(id)?.getBoundingClientRect();
    if (r && r.top <= LINEA_SECCION && r.bottom > LINEA_SECCION) return id;
  }
  return null;
}

/* ───────────────────── Remembered form data (this browser only) ───────────────────── */

/** Contact data of the last request sent from this browser without an account. */
export const MEMORIA_CONTACTO = "gametrans.contacto";
/** Email typed on the sign-in form, carried to «¿Has olvidado tu contraseña?». */
export const MEMORIA_EMAIL_ACCESO = "gametrans.email-acceso";

export function recordar(clave: string, datos: Record<string, string>, sesion = false) {
  try {
    (sesion ? sessionStorage : localStorage).setItem(clave, JSON.stringify(datos));
  } catch {
    // Private mode or storage disabled: remembering is only a convenience.
  }
}

function recuperar(clave: string, sesion: boolean): Record<string, string> {
  try {
    const crudo = (sesion ? sessionStorage : localStorage).getItem(clave);
    const datos: unknown = crudo ? JSON.parse(crudo) : null;
    return datos && typeof datos === "object" ? (datos as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/**
 * After mount, fills the still-empty fields of a form with remembered values.
 * `campos` maps input name → key of the remembered data. Fields the server
 * already filled (profile, echoed values) are never overwritten.
 */
export function useRellenarRecordado(
  formulario: RefObject<HTMLFormElement | null>,
  clave: string,
  campos: Record<string, string>,
  { activo = true, sesion = false }: { activo?: boolean; sesion?: boolean } = {},
) {
  const lista = JSON.stringify(campos);
  useEffect(() => {
    const form = formulario.current;
    if (!activo || !form) return;
    const datos = recuperar(clave, sesion);
    for (const [nombre, origen] of Object.entries(JSON.parse(lista) as Record<string, string>)) {
      const campo = form.elements.namedItem(nombre);
      const valor = datos[origen];
      if (campo instanceof HTMLInputElement && !campo.value && typeof valor === "string") campo.value = valor;
    }
  }, [formulario, clave, lista, activo, sesion]);
}
