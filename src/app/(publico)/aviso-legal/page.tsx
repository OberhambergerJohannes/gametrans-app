import type { Metadata } from "next";
import { Tarjeta } from "@/components/ui";
import { obtenerContenidos } from "@/modules/contenidos/contenidos";

export const metadata: Metadata = {
  title: "Información legal",
  description: "Aviso legal, política de privacidad y política de cookies de Grupo Gametrans.",
};

/** L1 Textos legales — RQNF-016 (LSSI-CE), RQNF-011 (RGPD, LOPDGDD). */
export default async function AvisoLegal() {
  const { legal, empresa, contacto } = await obtenerContenidos();
  const secciones = [
    { id: "aviso", titulo: "Aviso legal", texto: legal.aviso },
    { id: "privacidad", titulo: "Política de privacidad", texto: legal.privacidad },
    { id: "cookies", titulo: "Política de cookies", texto: legal.cookies },
  ];
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold">Información legal</h1>
      <nav aria-label="Secciones" className="mt-4 flex flex-wrap gap-2">
        {secciones.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="rounded-full border border-borde bg-white px-4 py-1.5 text-sm font-medium hover:border-marca hover:text-marca">
            {s.titulo}
          </a>
        ))}
      </nav>
      <div className="mt-6 space-y-5">
        {secciones.map((s) => (
          <Tarjeta key={s.id} id={s.id} className="scroll-mt-24">
            <h2 className="text-xl font-bold">{s.titulo}</h2>
            {s.id === "aviso" ? (
              <dl className="mt-3 grid gap-x-3 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
                <dt className="font-semibold">Titular:</dt>
                <dd>{empresa.razonSocial}</dd>
                <dt className="font-semibold">Domicilio:</dt>
                <dd>{contacto.direccion}</dd>
                <dt className="font-semibold">Teléfono:</dt>
                <dd>{contacto.telefonos[0]}</dd>
                <dt className="font-semibold">Correo electrónico:</dt>
                <dd>{contacto.email}</dd>
              </dl>
            ) : null}
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-tinta-suave">
              {s.texto.split(/\n\s*\n/).map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </Tarjeta>
        ))}
      </div>
    </div>
  );
}
