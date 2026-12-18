import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ResumenValorar } from "@/components/encuesta";
import { Cargando, InsigniaEstado, Migas, Tarjeta, TituloTarjeta } from "@/components/ui";
import { FormularioValoracion } from "@/components/valoracion";
import { porteParaValorar } from "@/modules/encuestas/consultas";
import { codigoPorte } from "@/modules/portes/codigos";
import { exigirCliente } from "@/modules/usuarios/sesion";

export const metadata: Metadata = { title: "Valorar porte" };

/** E1b «Valorar porte» — CU-019 from the client area. */
export default function ValorarPorte({ params }: PageProps<"/mis-portes/[id]/valorar">) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <Suspense fallback={<Cargando />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/mis-portes/[id]/valorar">["params"] }) {
  const { id } = await params;
  const usuario = await exigirCliente(`/mis-portes/${id}/valorar`);
  const porteId = Number(id);
  const p = Number.isInteger(porteId) ? await porteParaValorar(porteId, usuario.clienteId) : null;
  if (!p) notFound();
  if (p.encuesta) redirect(`/valorar/gracias?porte=${porteId}`);
  const codigo = codigoPorte(p.porteId, p.creadoEn);
  return (
    <>
      <Migas pasos={[{ texto: "Mis portes", href: "/mis-portes" }, { texto: codigo, href: `/mis-portes/${porteId}` }, { texto: "Valorar porte" }]} />
      <h1 className="flex flex-wrap items-center gap-3 text-3xl font-bold sm:text-4xl">
        Valorar porte {codigo}
        <InsigniaEstado estado={p.estado} />
      </h1>
      {p.estado === "COMPLETADO" ? (
        <>
          <p className="mt-2 mb-6 text-tinta-suave">El porte se ha completado. Cuéntanos qué tal fue el servicio: solo te llevará un minuto.</p>
          <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
            <Tarjeta>
              <TituloTarjeta icono="estrella">Tu valoración</TituloTarjeta>
              <FormularioValoracion porteId={porteId} volver="/mis-portes" />
            </Tarjeta>
            <ResumenValorar p={p} />
          </div>
        </>
      ) : (
        <p className="mt-4 text-tinta-suave">Podrás valorar este porte cuando se haya completado. Te avisaremos por correo.</p>
      )}
    </>
  );
}
