import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { recuentoEstados } from "@/modules/portes/consultas";
import { cerrarSesion } from "@/modules/usuarios/acciones";
import { exigirEmpleado } from "@/modules/usuarios/sesion";
import { EnlaceNav } from "./cliente";
import { Icono, type NombreIcono } from "./iconos";
import { cx } from "./ui";

/** G header: logo + «GESTIÓN INTERNA», global search, new-request bell and the signed-in employee. */
export function CabeceraGestion() {
  return (
    <header className="border-b border-borde bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/gestion/portes" className="flex items-center gap-3" aria-label="Panel de gestión, ir a Portes">
          <Image src="/img/logo.png" alt="" width={40} height={40} className="size-10" priority />
          <span className="leading-tight">
            <span className="block font-display font-bold tracking-wide">GRUPO GAMETRANS</span>
            <span className="block text-xs text-gris">Operador logístico · Sevilla</span>
          </span>
        </Link>
        <span className="hidden border-l border-borde py-2 pl-5 text-[11px] font-semibold tracking-[0.15em] text-gris sm:block">GESTIÓN INTERNA</span>
        <form action="/gestion/portes" role="search" className="order-last w-full sm:order-none sm:ml-auto sm:w-80">
          <input type="hidden" name="estado" value="TODOS" />
          <label className="flex items-center gap-2 rounded-boton bg-fondo-alt px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-marca/30">
            <Icono nombre="buscar" className="size-4 text-gris" />
            <span className="sr-only">Buscar</span>
            <input type="search" name="q" placeholder="Buscar porte, cliente o referencia" className="w-full bg-transparent outline-none placeholder:text-gris" />
          </label>
        </form>
        <Suspense fallback={<div className="ml-auto h-12 w-52 sm:ml-0" />}>
          <Empleado />
        </Suspense>
      </div>
    </header>
  );
}

async function Empleado() {
  const u = await exigirEmpleado();
  const cuentas = await recuentoEstados();
  const iniciales = u.nombre
    .split(/\s+/)
    .filter((p) => /^\p{L}/u.test(p))
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
  const nuevas = cuentas.PENDIENTE;
  return (
    <div className="ml-auto flex items-center gap-3 sm:ml-0">
      <Link
        href="/gestion/portes"
        className="relative rounded-boton p-2 hover:bg-fondo-alt"
        aria-label={nuevas ? `${nuevas} solicitudes pendientes de revisar` : "No hay solicitudes pendientes"}
        title={nuevas ? `${nuevas} solicitudes pendientes de revisar` : "No hay solicitudes pendientes"}
      >
        <Icono nombre="campana" className="size-5" />
        {nuevas ? <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-marca ring-2 ring-white" /> : null}
      </Link>
      <div className="flex items-center gap-3 rounded-tarjeta border border-borde py-1.5 pr-2 pl-1.5">
        <span className="grid size-9 place-items-center rounded-full bg-marca text-xs font-bold text-white" aria-hidden>
          {iniciales || "GT"}
        </span>
        <span className="text-sm leading-tight">
          <span className="block font-semibold">{u.nombre}</span>
          <span className="block text-xs text-gris">{u.puesto ?? "Personal de Gametrans"}</span>
        </span>
        <form action={cerrarSesion}>
          <button type="submit" className="rounded p-1.5 text-gris hover:bg-fondo-alt hover:text-tinta" title="Cerrar sesión" aria-label="Cerrar sesión">
            <Icono nombre="salir" className="size-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

const MENU: { href: string; texto: string; icono: NombreIcono; insignia?: "PENDIENTE" | "INCIDENTADO" }[] = [
  { href: "/gestion/portes", texto: "Portes", icono: "bandeja", insignia: "PENDIENTE" },
  { href: "/gestion/ordenes", texto: "Órdenes de carga", icono: "documento" },
  { href: "/gestion/albaranes", texto: "Albaranes", icono: "lista" },
  { href: "/gestion/en-curso", texto: "En curso e incidencias", icono: "camion", insignia: "INCIDENTADO" },
  { href: "/gestion/encuestas", texto: "Encuestas", icono: "mensaje" },
  { href: "/gestion/transportistas", texto: "Transportistas", icono: "usuarios" },
  { href: "/gestion/contenidos", texto: "Web", icono: "globo" },
];

/** G second bar (menu with counters: new requests, open incidents). */
export function MenuGestion() {
  return (
    <nav aria-label="Panel de gestión" className="border-b border-borde bg-white">
      <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-2 sm:px-6">
        {MENU.map((m) => (
          <EnlaceNav
            key={m.href}
            href={m.href}
            className="flex shrink-0 items-center gap-2 rounded-boton px-3 py-2 text-sm font-medium text-tinta-suave hover:bg-fondo-alt hover:text-tinta"
            activa="bg-marca-suave! text-marca!"
          >
            <Icono nombre={m.icono} className="size-4" />
            {m.texto}
            {m.insignia ? (
              <Suspense fallback={null}>
                <Insignia estado={m.insignia} />
              </Suspense>
            ) : null}
          </EnlaceNav>
        ))}
      </div>
    </nav>
  );
}

async function Insignia({ estado }: { estado: "PENDIENTE" | "INCIDENTADO" }) {
  await exigirEmpleado();
  const n = (await recuentoEstados())[estado];
  if (!n) return null;
  return (
    <span
      className={cx("grid min-w-5 place-items-center rounded-full px-1 text-[11px] font-bold text-white", estado === "PENDIENTE" ? "bg-marca" : "bg-amber-700")}
      aria-label={`${n} ${estado === "PENDIENTE" ? "pendientes" : "incidentados"}`}
    >
      {n}
    </span>
  );
}
