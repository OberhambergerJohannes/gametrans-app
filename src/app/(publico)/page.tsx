import Image from "next/image";
import Link from "next/link";
import { Icono, type NombreIcono } from "@/components/iconos";
import { Mapa } from "@/components/mapa";
import { boton, cx } from "@/components/ui";
import { enlaceTelefono, enlaceWhatsapp } from "@/lib/formato";
import { obtenerContenidos } from "@/modules/contenidos/contenidos";

const ICONO_SERVICIO: Record<string, NombreIcono> = { CARGA_COMPLETA: "camion", GRUPAJE: "cajas", CARGA_PARCIAL: "palet" };
const ICONO_VALOR: NombreIcono[] = ["camion", "reloj", "escudo"];

/** W1 Inicio — CU-013 / CU-014: present the company and lead to «Solicitar porte» (OBJN-001). */
export default async function Inicio() {
  const { inicio, servicios, quienes_somos, contacto } = await obtenerContenidos();

  return (
    <>
      {/* Portada */}
      <section className="relative isolate overflow-hidden bg-pie text-white">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(228,33,42,0.45),transparent_55%),linear-gradient(135deg,#1e1e1b_0%,#2b2b28_60%,#3a1416_100%)]" />
        <Icono nombre="camion" className="absolute -right-16 bottom-0 -z-10 size-[28rem] text-white/5" strokeWidth={1} />
        <div className="mx-auto max-w-5xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <p className="mb-5 inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-white/90">
            ● {inicio.etiqueta}
          </p>
          <h1 className="text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">{inicio.titular}</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/85 sm:text-xl">{inicio.subtitulo}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/solicitar-porte" className={cx(boton.primario, "px-6 py-3 text-base")}>
              Solicitar porte
            </Link>
            <a href={enlaceWhatsapp(contacto.whatsapp)} className={cx(boton.whatsapp, "px-6 py-3 text-base")}>
              <Icono nombre="whatsapp" className="size-5" />
              WhatsApp {contacto.whatsapp}
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-white/75">
            {inicio.ventajas.map((v) => (
              <li key={v} className="flex items-center gap-1.5">
                <Icono nombre="check" className="size-4 text-whatsapp" />
                {v}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Banda de valores */}
      <section aria-label="Nuestras prioridades" className="border-b border-borde bg-white">
        <ul className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:grid-cols-3 sm:px-6">
          {quienes_somos.valores.map((v, i) => (
            <li key={v.titulo} className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-marca-suave text-marca">
                <Icono nombre={ICONO_VALOR[i % ICONO_VALOR.length]} className="size-5" />
              </span>
              <span className="font-semibold">{v.titulo}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Servicios */}
      <section id="servicios" className="scroll-mt-20 bg-fondo-alt">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="text-2xl font-bold sm:text-3xl">Nuestros servicios</h2>
          <p className="mt-2 max-w-2xl text-tinta-suave">
            Transporte de mercancías por carretera en toda España para fábricas y empresas.
          </p>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {servicios.map((s) => (
              <article key={s.tipo} className="flex flex-col rounded-tarjeta border border-borde bg-white p-6 shadow-sm">
                <Icono nombre={ICONO_SERVICIO[s.tipo] ?? "camion"} className="size-10 text-marca" />
                <h3 className="mt-4 text-lg font-bold">{s.titulo}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-tinta-suave">{s.texto}</p>
                <Link href={`/solicitar-porte?servicio=${s.tipo}`} className="mt-5 text-sm font-semibold text-marca hover:underline">
                  Solicitar {s.titulo.toLowerCase()} →
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Cómo funciona */}
      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="text-2xl font-bold sm:text-3xl">Cómo funciona</h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {inicio.pasos.map((p, i) => (
              <li key={p.titulo} className="rounded-tarjeta border border-borde p-5">
                <span className="grid size-9 place-items-center rounded-full bg-marca font-display font-bold text-white">{i + 1}</span>
                <h3 className="mt-3 font-bold">{p.titulo}</h3>
                <p className="mt-1.5 text-sm text-tinta-suave">{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Quiénes somos + contacto */}
      <section className="border-t border-borde bg-fondo-alt">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold text-marca">Quiénes somos</h2>
            <p className="mt-3 leading-relaxed text-tinta-suave">{quienes_somos.parrafos[0]}</p>
            <div className="mt-5 flex items-center gap-4">
              <Image src="/img/edificio-acropolis.jpg" alt="Edificio Acrópolis, sede de Grupo Gametrans en Sevilla" width={160} height={120} className="rounded-boton object-cover" />
              <Link href="/quienes-somos" className={boton.neutro}>
                Leer más
              </Link>
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <h2 className="text-2xl font-bold">Contacto y ubicación</h2>
              <ul className="mt-4 space-y-3 text-sm">
                <li className="flex gap-2">
                  <Icono nombre="ubicacion" className="mt-0.5 size-4 shrink-0 text-marca" />
                  {contacto.direccion}
                </li>
                <li className="flex gap-2">
                  <Icono nombre="telefono" className="mt-0.5 size-4 shrink-0 text-marca" />
                  <a href={enlaceTelefono(contacto.telefonos[0])} className="hover:text-marca">
                    {contacto.telefonos.join(" / ")}
                  </a>
                </li>
                <li className="flex gap-2">
                  <Icono nombre="correo" className="mt-0.5 size-4 shrink-0 text-marca" />
                  <a href={`mailto:${contacto.email}`} className="break-all hover:text-marca">
                    {contacto.email}
                  </a>
                </li>
              </ul>
              <Link href="/contacto" className="mt-4 inline-block text-sm font-semibold text-marca hover:underline">
                Todos los datos de contacto →
              </Link>
            </div>
            <Mapa mapa={contacto.mapa} className="h-56" />
          </div>
        </div>
      </section>
    </>
  );
}
