import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { enlaceTelefono } from "@/lib/formato";
import { obtenerContenidos } from "@/modules/contenidos/contenidos";
import { cerrarSesion } from "@/modules/usuarios/acciones";
import { usuarioActual } from "@/modules/usuarios/sesion";
import { EnlaceNav } from "./cliente";
import { Icono } from "./iconos";
import { boton, cx } from "./ui";

/** Corporate logo and name (RQNF-015). */
export function Logo({ claro = false, compacto = false }: { claro?: boolean; compacto?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Grupo Gametrans, ir al inicio">
      <Image src="/img/logo.png" alt="" width={44} height={44} className={cx("size-10 shrink-0", claro && "rounded-full bg-white p-0.5")} priority />
      <span className={cx("font-display font-bold leading-tight tracking-wide", compacto ? "text-sm" : "text-base sm:text-lg", claro ? "text-white" : "text-tinta")}>
        GRUPO GAMETRANS, S.L.
      </span>
    </Link>
  );
}

const NAV = [
  { href: "/", texto: "Inicio", exacto: true },
  { href: "/#servicios", texto: "Servicios", exacto: true },
  { href: "/quienes-somos", texto: "Quiénes somos" },
  { href: "/contacto", texto: "Contacto" },
];

/** Right side of the header: depends on the session, so it streams in (Cache Components). */
async function AccionesUsuario() {
  const usuario = await usuarioActual();
  if (!usuario) {
    return (
      <>
        <Link href="/acceder" className={boton.primario}>
          Acceder
        </Link>
        <Link href="/solicitar-porte" className={cx(boton.secundario, "hidden sm:inline-flex")}>
          Solicitar porte
        </Link>
      </>
    );
  }
  const area = usuario.rol === "EMPLEADO" ? "/gestion/portes" : "/mis-portes";
  const corto = usuario.nombre.split(/\s+/).slice(0, 2).join(" ");
  return (
    <>
      <Link href={area} className={cx(boton.neutro, "max-w-56 py-2")} title={usuario.nombre}>
        <Icono nombre="usuario" className="size-4 shrink-0" />
        <span className="truncate">{usuario.rol === "EMPLEADO" ? "Panel de gestión" : corto}</span>
      </Link>
      {usuario.rol === "CLIENTE" ? (
        <Link href="/solicitar-porte" className={cx(boton.primario, "hidden sm:inline-flex")}>
          Solicitar porte
        </Link>
      ) : null}
      <form action={cerrarSesion}>
        <button type="submit" className="rounded-boton p-2 text-gris hover:bg-fondo-alt hover:text-tinta" title="Cerrar sesión" aria-label="Cerrar sesión">
          <Icono nombre="salir" className="size-5" />
        </button>
      </form>
    </>
  );
}

function AccionesInvitado() {
  return (
    <>
      <Link href="/acceder" className={boton.primario}>
        Acceder
      </Link>
      <Link href="/solicitar-porte" className={cx(boton.secundario, "hidden sm:inline-flex")}>
        Solicitar porte
      </Link>
    </>
  );
}

export async function CabeceraPublica() {
  const { contacto } = await obtenerContenidos();
  const telefono = contacto.telefonos[0];
  const enlace = "rounded px-1 py-1 text-[15px] font-medium text-tinta hover:text-marca";
  return (
    <header className="sticky top-0 z-30 border-b border-borde bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Logo />
        <nav aria-label="Principal" className="hidden items-center gap-6 lg:flex">
          {NAV.map((n) => (
            <EnlaceNav key={n.href} href={n.href} exacto={n.exacto} className={enlace} activa="text-marca underline decoration-2 underline-offset-8">
              {n.texto}
            </EnlaceNav>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <a href={enlaceTelefono(telefono)} className="hidden items-center gap-1.5 font-semibold text-tinta hover:text-marca xl:flex">
            <Icono nombre="telefono" className="size-4 text-marca" />
            {telefono}
          </a>
          <Suspense fallback={<AccionesInvitado />}>
            <AccionesUsuario />
          </Suspense>
          <details className="group relative lg:hidden">
            <summary className="list-none rounded-boton p-2 hover:bg-fondo-alt [&::-webkit-details-marker]:hidden" aria-label="Menú">
              <Icono nombre="menu" className="size-6" />
            </summary>
            <nav aria-label="Menú móvil" className="absolute right-0 mt-2 w-56 rounded-tarjeta border border-borde bg-white p-2 shadow-lg">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="block rounded px-3 py-2 hover:bg-fondo-alt">
                  {n.texto}
                </Link>
              ))}
              <Link href="/solicitar-porte" className="block rounded px-3 py-2 font-semibold text-marca hover:bg-fondo-alt">
                Solicitar porte
              </Link>
              <a href={enlaceTelefono(telefono)} className="block rounded px-3 py-2 hover:bg-fondo-alt">
                Llamar al {telefono}
              </a>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

/** Footer of every public screen, with the legal texts required by RQNF-016. */
export async function PiePublico() {
  const { contacto, empresa } = await obtenerContenidos();
  return (
    <footer className="mt-auto bg-pie text-sm text-white/75">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:grid-cols-3 sm:px-6">
        <div>
          <p className="font-display font-semibold text-white">{empresa.razonSocial}</p>
          <p className="mt-1">{empresa.lema}</p>
        </div>
        <div>
          <p>{contacto.direccion}</p>
          <p className="mt-1">
            Tel. {contacto.telefonos.join(" · ")} · WhatsApp {contacto.whatsapp}
          </p>
          <p className="mt-1">{contacto.email}</p>
        </div>
        <nav aria-label="Textos legales" className="flex flex-col gap-1 sm:items-end">
          <Link href="/aviso-legal" className="hover:text-white">
            Aviso legal
          </Link>
          <Link href="/aviso-legal#privacidad" className="hover:text-white">
            Política de privacidad
          </Link>
          <Link href="/aviso-legal#cookies" className="hover:text-white">
            Política de cookies
          </Link>
        </nav>
      </div>
    </footer>
  );
}

/** C4/C5/C7/C8 second bar: «Mis portes · Solicitar porte · Mi cuenta». */
export function SubnavCliente() {
  const enlace = "flex items-center gap-2 rounded-boton px-3 py-2 text-sm font-medium text-tinta-suave hover:bg-fondo-alt hover:text-tinta";
  const activa = "bg-marca-suave! text-marca!";
  return (
    <nav aria-label="Área de cliente" className="border-b border-borde bg-white">
      <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-2 sm:px-6">
        <EnlaceNav href="/mis-portes" className={enlace} activa={activa}>
          <Icono nombre="bandeja" className="size-4" />
          Mis portes
        </EnlaceNav>
        <EnlaceNav href="/solicitar-porte" className={enlace} activa={activa}>
          <Icono nombre="paquete" className="size-4" />
          Solicitar porte
        </EnlaceNav>
        <EnlaceNav href="/mi-cuenta" className={enlace} activa={activa}>
          <Icono nombre="usuario" className="size-4" />
          Mi cuenta
        </EnlaceNav>
      </div>
    </nav>
  );
}

/** Shows the client bar on shared screens (W4/C7, E2) only to a signed-in client. */
export async function SubnavSiCliente() {
  const usuario = await usuarioActual();
  return usuario?.rol === "CLIENTE" ? <SubnavCliente /> : null;
}
