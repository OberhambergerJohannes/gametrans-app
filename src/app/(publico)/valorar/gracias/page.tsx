import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icono } from "@/components/iconos";
import { SubnavSiCliente } from "@/components/sitio";
import { boton, Cargando, Estrellas, InsigniaEstado } from "@/components/ui";
import { fecha } from "@/lib/formato";
import { primero } from "@/lib/url";
import { porteParaValorar } from "@/modules/encuestas/consultas";
import { verificarTokenEncuesta } from "@/modules/encuestas/token";
import { codigoPorte, ETIQUETA_SERVICIO } from "@/modules/portes/codigos";
import { usuarioActual } from "@/modules/usuarios/sesion";

export const metadata: Metadata = { title: "Valoración enviada", robots: { index: false } };

/** E2 «¡Gracias por tu opinión!» — shows what was saved (CU-019). */
export default function Gracias({ searchParams }: PageProps<"/valorar/gracias">) {
  return (
    <div className="flex-1 bg-fondo-alt">
      <Suspense fallback={null}>
        <SubnavSiCliente />
      </Suspense>
      <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
        <Suspense fallback={<Cargando />}>
          <Contenido searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/valorar/gracias">["searchParams"] }) {
  const params = await searchParams;
  let ids = verificarTokenEncuesta(primero(params.t));
  let conCuenta = false;
  if (!ids) {
    const usuario = await usuarioActual();
    const porteId = Number(primero(params.porte));
    if (usuario?.clienteId && Number.isInteger(porteId)) ids = { porteId, clienteId: usuario.clienteId };
    conCuenta = Boolean(usuario?.clienteId);
  }
  const p = ids ? await porteParaValorar(ids.porteId, ids.clienteId) : null;
  if (!p?.encuesta) notFound();
  const codigo = codigoPorte(p.porteId, p.creadoEn);

  return (
    <div className="rounded-tarjeta border border-borde bg-white p-8 text-center shadow-sm">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-green-50 text-green-700">
        <Icono nombre="check" className="size-8" />
      </span>
      <h1 className="mt-4 text-3xl font-bold">¡Gracias por tu opinión!</h1>
      <p className="mx-auto mt-2 max-w-lg text-tinta-suave">
        Tu valoración del porte {codigo} se ha enviado correctamente. Tus opiniones nos ayudan a mejorar la calidad y la puntualidad de nuestros
        transportes.
      </p>
      <dl className="mt-6 divide-y divide-borde rounded-tarjeta border border-borde text-left text-sm">
        {(
          [
            ["Porte", <span key="p" className="flex items-center gap-2">{codigo} <InsigniaEstado estado={p.estado} /></span>],
            ["Ruta", `${p.origen} → ${p.destino}`],
            ["Tipo de servicio", ETIQUETA_SERVICIO[p.tipoServicio]],
            ["Entrega", fecha(p.fechaEntrega ?? p.fechaTransporte)],
            ["Tu puntuación", <span key="v" className="flex items-center gap-2"><Estrellas valor={p.encuesta.valoracion} /> {p.encuesta.valoracion} de 5</span>],
          ] as [string, React.ReactNode][]
        ).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-gris">{k}</dt>
            <dd className="text-right font-semibold">{v}</dd>
          </div>
        ))}
        {p.encuesta.comentario ? (
          <div className="px-4 py-3">
            <dt className="text-gris">Tu comentario</dt>
            <dd className="mt-1 italic">«{p.encuesta.comentario}»</dd>
          </div>
        ) : null}
      </dl>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className={boton.neutro}>
          Ir a la web de Gametrans
        </Link>
        {conCuenta ? (
          <Link href="/mis-portes" className={boton.primario}>
            Volver a Mis portes
          </Link>
        ) : null}
      </div>
    </div>
  );
}
