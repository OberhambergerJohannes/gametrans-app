import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icono } from "@/components/iconos";
import { SubnavSiCliente } from "@/components/sitio";
import { boton, Cargando, Tarjeta } from "@/components/ui";
import { db, schema } from "@/db";
import { enlaceTelefono, enlaceWhatsapp, fechaInput } from "@/lib/formato";
import { obtenerContenidos } from "@/modules/contenidos/contenidos";
import { ETIQUETA_SERVICIO, type TipoServicio } from "@/modules/portes/codigos";
import { usuarioActual } from "@/modules/usuarios/sesion";
import { FormularioSolicitud, type DatosIniciales, type PerfilCliente, type Sugerencias } from "./formulario";

export const metadata: Metadata = {
  title: "Solicitar porte",
  description: "Solicita un transporte de mercancías por carretera en unos minutos, sin necesidad de registrarte.",
};

/** W4 (sin cuenta) / C7 (cliente con sesión, autocompletado) — CU-001. */
export default function SolicitarPorte({ searchParams }: PageProps<"/solicitar-porte">) {
  return (
    <div className="bg-fondo-alt">
      <Suspense fallback={null}>
        <SubnavSiCliente />
      </Suspense>
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_18rem]">
        <div>
          <h1 className="text-3xl font-bold">Solicitar porte</h1>
          <p className="mt-1 mb-6 text-sm text-gris">Rellena el formulario en menos de 5 minutos. Te confirmaremos la recepción por correo.</p>
          <Suspense fallback={<Cargando texto="Preparando el formulario…" />}>
            <Formulario searchParams={searchParams} />
          </Suspense>
        </div>
        <aside className="space-y-5 lg:pt-16">
          <Suspense fallback={null}>
            <YaTienesCuenta />
          </Suspense>
          <AtencionDirecta />
        </aside>
      </div>
    </div>
  );
}

async function Formulario({ searchParams }: { searchParams: PageProps<"/solicitar-porte">["searchParams"] }) {
  const [usuario, params] = await Promise.all([usuarioActual(), searchParams]);
  const servicio = typeof params.servicio === "string" && params.servicio in ETIQUETA_SERVICIO ? (params.servicio as TipoServicio) : undefined;

  let inicial: DatosIniciales = { tipoServicio: servicio };
  let perfil: PerfilCliente | null = null;
  let sugerencias: Sugerencias = { origenes: [], destinos: [] };
  if (usuario?.rol === "CLIENTE" && usuario.clienteId) {
    // CU-022 / RQF-004: preload the profile of the signed-in client, plus what they asked for before.
    const [[c], anteriores] = await Promise.all([
      db().select().from(schema.clientes).where(eq(schema.clientes.id, usuario.clienteId)).limit(1),
      db()
        .select({ tipoServicio: schema.ordenesCarga.tipoServicio, origen: schema.ordenesCarga.origen, destino: schema.ordenesCarga.destino })
        .from(schema.ordenesCarga)
        .where(eq(schema.ordenesCarga.clienteId, usuario.clienteId))
        .orderBy(desc(schema.ordenesCarga.creadoEn))
        .limit(50),
    ]);
    if (c) {
      inicial = {
        ...inicial,
        personaContacto: c.personaContacto ?? "",
        empresa: c.nombre,
        email: c.email,
        telefono: c.telefono,
        origen: c.domicilioCargas ?? "",
        // A link from «Servicios» wins; otherwise the type of their last porte.
        tipoServicio: servicio ?? anteriores[0]?.tipoServicio,
      };
      perfil = { domicilioOficinas: c.domicilioOficinas, domicilioCargas: c.domicilioCargas, formaPago: c.formaPago };
      sugerencias = {
        origenes: distintos([c.domicilioCargas, ...anteriores.map((a) => a.origen)]),
        destinos: distintos(anteriores.map((a) => a.destino)),
      };
    }
  }
  return <FormularioSolicitud inicial={inicial} perfil={perfil} sugerencias={sugerencias} hoy={fechaInput(new Date())} />;
}

/** Most recent first, without blanks or repeats (case-insensitive), at most 10. */
function distintos(valores: (string | null)[]): string[] {
  const vistos = new Set<string>();
  const salida: string[] = [];
  for (const v of valores) {
    const t = v?.trim();
    if (!t || vistos.has(t.toLowerCase())) continue;
    vistos.add(t.toLowerCase());
    salida.push(t);
  }
  return salida.slice(0, 10);
}

async function YaTienesCuenta() {
  const usuario = await usuarioActual();
  if (usuario) return null;
  return (
    <Tarjeta>
      <h2 className="font-bold">¿Ya tienes cuenta?</h2>
      <p className="mt-1 text-sm text-tinta-suave">Inicia sesión para que se completen tus datos y puedas seguir tus portes.</p>
      <Link href="/acceder?siguiente=/solicitar-porte" className={`${boton.secundario} mt-4 w-full`}>
        Iniciar sesión
      </Link>
    </Tarjeta>
  );
}

async function AtencionDirecta() {
  const { contacto } = await obtenerContenidos();
  return (
    <Tarjeta>
      <h2 className="font-bold">Atención directa</h2>
      <p className="mt-1 text-sm text-tinta-suave">¿Tienes dudas o prefieres que lo apuntemos nosotros?</p>
      <a href={enlaceTelefono(contacto.telefonos[0])} className="mt-3 flex items-center gap-2 text-xl font-bold hover:text-marca">
        <Icono nombre="telefono" className="size-5 text-marca" />
        {contacto.telefonos[0]}
      </a>
      <a href={enlaceWhatsapp(contacto.whatsapp, "Hola, quiero solicitar un porte.")} className={`${boton.whatsapp} mt-4 w-full`}>
        <Icono nombre="whatsapp" className="size-4" />
        WhatsApp {contacto.whatsapp}
      </a>
    </Tarjeta>
  );
}
