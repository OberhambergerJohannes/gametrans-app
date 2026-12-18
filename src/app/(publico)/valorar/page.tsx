import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ResumenValorar } from "@/components/encuesta";
import { Aviso, Cargando, InsigniaEstado, Tarjeta, TituloTarjeta } from "@/components/ui";
import { FormularioValoracion } from "@/components/valoracion";
import { porteParaValorar } from "@/modules/encuestas/consultas";
import { verificarTokenEncuesta } from "@/modules/encuestas/token";
import { codigoPorte } from "@/modules/portes/codigos";
import { primero } from "@/lib/url";

export const metadata: Metadata = { title: "Valorar porte", robots: { index: false } };

/** E1a — CU-019 from the signed link in the «Completado» email: no account needed. */
export default function ValorarConEnlace({ searchParams }: PageProps<"/valorar">) {
  return (
    <div className="bg-fondo-alt">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
        <Suspense fallback={<Cargando />}>
          <Contenido searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/valorar">["searchParams"] }) {
  const token = primero((await searchParams).t);
  const ids = verificarTokenEncuesta(token);
  const p = ids ? await porteParaValorar(ids.porteId, ids.clienteId) : null;
  if (!ids || !p) {
    return (
      <Aviso className="max-w-xl">
        Este enlace de valoración no es válido. Comprueba que lo has copiado entero desde el correo, o llámanos al 954 999 138.
      </Aviso>
    );
  }
  if (p.encuesta) redirect(`/valorar/gracias?t=${encodeURIComponent(token)}`);
  const codigo = codigoPorte(p.porteId, p.creadoEn);
  return (
    <>
      <h1 className="flex flex-wrap items-center gap-3 text-3xl font-bold sm:text-4xl">
        Valorar porte {codigo}
        <InsigniaEstado estado={p.estado} />
      </h1>
      <p className="mt-2 mb-6 text-tinta-suave">
        Hola, {p.cliente}. El porte se ha completado. Cuéntanos qué tal fue el servicio: solo te llevará un minuto.
      </p>
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <Tarjeta>
          <TituloTarjeta icono="estrella">Tu valoración</TituloTarjeta>
          <FormularioValoracion porteId={p.porteId} token={token} volver="/" />
        </Tarjeta>
        <ResumenValorar p={p} />
      </div>
    </>
  );
}
