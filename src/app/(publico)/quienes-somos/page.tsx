import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Icono, type NombreIcono } from "@/components/iconos";
import { boton } from "@/components/ui";
import { obtenerContenidos } from "@/modules/contenidos/contenidos";

export const metadata: Metadata = {
  title: "Quiénes somos",
  description: "Grupo Gametrans: operador logístico nacional con sede en Sevilla y más de 35 años de experiencia.",
};

const ICONO_VALOR: NombreIcono[] = ["camion", "reloj", "escudo"];
const ICONO_DEPARTAMENTO: NombreIcono[] = ["usuarios", "ruta", "documento", "euro"];

/** W2 Quiénes somos — CU-013, RQG-028. */
export default async function QuienesSomos() {
  const { quienes_somos: q } = await obtenerContenidos();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold text-marca sm:text-4xl">Quiénes somos</h1>
      <p className="mt-2 text-lg font-medium">{q.subtitulo}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <div className="space-y-4 leading-relaxed text-tinta-suave">
            {q.parrafos.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Image src="/img/oficinas.jpg" alt="Oficinas de Grupo Gametrans" width={900} height={1600} className="h-64 w-full rounded-tarjeta object-cover" />
            <Image src="/img/despacho.jpg" alt="Despacho de las oficinas de Grupo Gametrans" width={900} height={1600} className="h-64 w-full rounded-tarjeta object-cover" />
          </div>
        </div>
        <ul className="space-y-4">
          {q.valores.map((v, i) => (
            <li key={v.titulo} className="flex gap-4 rounded-tarjeta border border-borde bg-white p-5 shadow-sm">
              <Icono nombre={ICONO_VALOR[i % ICONO_VALOR.length]} className="size-9 shrink-0 text-marca" />
              <div>
                <h2 className="font-bold">{v.titulo}</h2>
                <p className="mt-1 text-sm text-tinta-suave">{v.texto}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <h2 className="mt-14 text-2xl font-bold">Nuestros departamentos</h2>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {q.departamentos.map((d, i) => (
          <li key={d.nombre} className="rounded-tarjeta border border-borde bg-white p-5">
            <div className="flex items-center gap-2">
              <Icono nombre={ICONO_DEPARTAMENTO[i % ICONO_DEPARTAMENTO.length]} className="size-6 text-marca" />
              <h3 className="font-bold">{d.nombre}</h3>
            </div>
            {d.texto ? <p className="mt-2 text-sm text-tinta-suave">{d.texto}</p> : null}
          </li>
        ))}
      </ul>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-tarjeta bg-marca-suave p-6">
        <p className="font-semibold">¿Tienes una carga que mover? Pide tu porte en unos minutos.</p>
        <div className="flex gap-2">
          <Link href="/solicitar-porte" className={boton.primario}>
            Solicitar porte
          </Link>
          <Link href="/contacto" className={boton.secundario}>
            Contacto
          </Link>
        </div>
      </div>
    </div>
  );
}
