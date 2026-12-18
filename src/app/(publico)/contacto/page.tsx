import type { Metadata } from "next";
import { Icono } from "@/components/iconos";
import { Mapa } from "@/components/mapa";
import { boton, Tarjeta } from "@/components/ui";
import { enlaceTelefono, enlaceWhatsapp } from "@/lib/formato";
import { obtenerContenidos } from "@/modules/contenidos/contenidos";

export const metadata: Metadata = {
  title: "Contacto y ubicación",
  description: "Teléfono, WhatsApp, correo electrónico y dirección de Grupo Gametrans en Sevilla.",
};

/** W3 Contacto y ubicación — CU-014, RQG-029, RQF-010. */
export default async function Contacto() {
  const { contacto: c, empresa } = await obtenerContenidos();
  const dato = "flex gap-3";
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Contacto y ubicación</h1>
      <p className="mt-2 text-tinta-suave">Llámanos, escríbenos por WhatsApp o por correo, o ven a vernos a nuestras oficinas.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Tarjeta>
          <h2 className="text-xl font-bold">Información de contacto</h2>
          <dl className="mt-5 space-y-4">
            <div className={dato}>
              <Icono nombre="ubicacion" className="mt-0.5 size-5 shrink-0 text-marca" />
              <div>
                <dt className="font-semibold">Dirección</dt>
                <dd className="text-tinta-suave">
                  {empresa.razonSocial}
                  <br />
                  {c.direccion}
                </dd>
              </div>
            </div>
            <div className={dato}>
              <Icono nombre="telefono" className="mt-0.5 size-5 shrink-0 text-marca" />
              <div>
                <dt className="font-semibold">Teléfonos</dt>
                <dd className="text-tinta-suave">
                  {c.telefonos.map((t, i) => (
                    <span key={t}>
                      {i > 0 ? " / " : ""}
                      <a href={enlaceTelefono(t)} className="hover:text-marca">
                        {t}
                      </a>
                    </span>
                  ))}
                </dd>
              </div>
            </div>
            <div className={dato}>
              <Icono nombre="whatsapp" className="mt-0.5 size-5 shrink-0 text-whatsapp" />
              <div>
                <dt className="font-semibold">WhatsApp</dt>
                <dd className="text-tinta-suave">{c.whatsapp}</dd>
              </div>
            </div>
            <div className={dato}>
              <Icono nombre="correo" className="mt-0.5 size-5 shrink-0 text-marca" />
              <div>
                <dt className="font-semibold">Correo electrónico</dt>
                <dd className="break-all text-tinta-suave">{c.email}</dd>
              </div>
            </div>
          </dl>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <a href={enlaceTelefono(c.telefonos[0])} className={boton.primario}>
              <Icono nombre="telefono" className="size-4" />
              Llamar ahora
            </a>
            <a href={enlaceWhatsapp(c.whatsapp, "Hola, me gustaría información sobre un transporte.")} className={boton.whatsapp}>
              <Icono nombre="whatsapp" className="size-4" />
              Abrir WhatsApp
            </a>
            <a href={`mailto:${c.email}`} className={`${boton.oscuro} sm:col-span-2`}>
              <Icono nombre="correo" className="size-4" />
              Enviar correo
            </a>
          </div>
        </Tarjeta>

        <Tarjeta className="flex flex-col">
          <h2 className="text-xl font-bold">Ubicación en el mapa</h2>
          <Mapa mapa={c.mapa} className="mt-4 flex flex-1 flex-col [&>iframe]:flex-1" />
          {c.indicaciones ? (
            <div className="mt-4 text-sm">
              <p className="font-semibold">Indicaciones de llegada</p>
              <p className="text-tinta-suave">{c.indicaciones}</p>
            </div>
          ) : null}
        </Tarjeta>
      </div>
    </div>
  );
}
