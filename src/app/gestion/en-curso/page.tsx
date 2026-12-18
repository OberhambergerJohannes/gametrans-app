import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icono } from "@/components/iconos";
import { Cargando, Cifra, cx, InsigniaEstado, Tarjeta, TituloTarjeta, Vacio } from "@/components/ui";
import { diaMesHora, hora } from "@/lib/formato";
import { codigoPorte } from "@/modules/portes/codigos";
import { panelEnCurso, type PorteEnCurso } from "@/modules/portes/consultas";
import { exigirEmpleado } from "@/modules/usuarios/sesion";

export const metadata: Metadata = { title: "En curso e incidencias" };

/** G3 — CU-007 / CU-009: portes on the road and open incidents, incidents first. */
export default function EnCurso() {
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold sm:text-4xl">En curso e incidencias</h1>
      <Suspense fallback={<Cargando />}>
        <Panel />
      </Suspense>
    </>
  );
}

function detalleTiempo(p: PorteEnCurso) {
  if (p.estado === "INCIDENTADO") return p.ultimoComentario ?? "Incidencia sin comentario";
  const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
  const entregaHoy = p.fechaEntrega?.toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }) === hoy;
  if (p.conRetraso) return `Entrega prevista ${diaMesHora(p.fechaEntrega)}: con retraso`;
  if (entregaHoy) return `Entrega a las ${hora(p.fechaEntrega)}`;
  return `Salió el ${diaMesHora(p.ultimoCambio)}`;
}

async function Panel() {
  await exigirEmpleado("/gestion/en-curso");
  const d = await panelEnCurso();
  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Cifra titulo="En progreso" valor={d.enProgreso} detalle={`${d.salieronHoy} ${d.salieronHoy === 1 ? "salió" : "salieron"} hoy`} />
        <Cifra titulo="Incidentado" valor={d.incidentados} detalle={d.incidentados ? "Sin resolver" : "Ninguna abierta"} />
        <Cifra titulo="Entregas previstas hoy" valor={d.entregasHoy} detalle={`${d.conRetraso} con retraso`} />
      </div>
      <Tarjeta className="max-w-3xl">
        <TituloTarjeta icono="camion">Portes en curso</TituloTarjeta>
        {d.portes.length === 0 ? (
          <Vacio>No hay portes en curso ahora mismo.</Vacio>
        ) : (
          <ul className="space-y-3">
            {d.portes.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/gestion/portes/${p.id}`}
                  className={cx(
                    "block rounded-tarjeta border p-4 transition hover:shadow-md",
                    p.estado === "INCIDENTADO" ? "border-marca bg-marca-suave" : "border-borde bg-white",
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-display text-lg font-semibold">{codigoPorte(p.id, p.creadoEn)}</p>
                    <InsigniaEstado estado={p.estado} />
                  </div>
                  <p className="mt-1">
                    {p.clientes} · {p.origen} → {p.destino}
                  </p>
                  <p className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-tinta-suave">
                    <span className="flex items-center gap-1.5">
                      <Icono nombre="usuario" className="size-4" />
                      {p.chofer ?? "Chófer sin indicar"}
                    </span>
                    <span className={cx("flex items-center gap-1.5", p.conRetraso && "font-semibold text-marca-hover")}>
                      <Icono nombre="reloj" className="size-4" />
                      {detalleTiempo(p)}
                    </span>
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </>
  );
}
