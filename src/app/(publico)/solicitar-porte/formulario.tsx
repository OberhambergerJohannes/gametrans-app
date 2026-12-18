"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { BotonEnviar, MEMORIA_CONTACTO, recordar, useClaveFormulario, useRellenarRecordado } from "@/components/cliente";
import { Icono } from "@/components/iconos";
import { AreaTexto, Aviso, boton, Campo, cx, Entrada, InsigniaEstado, Tarjeta } from "@/components/ui";
import { fecha } from "@/lib/formato";
import { enviarSolicitud, type EstadoSolicitud, type ResumenSolicitud } from "@/modules/portes/acciones";
import { ETIQUETA_SERVICIO, type TipoServicio } from "@/modules/portes/codigos";

export type DatosIniciales = {
  personaContacto?: string;
  empresa?: string;
  email?: string;
  telefono?: string;
  origen?: string;
  tipoServicio?: TipoServicio;
};

/** Places this client used before, offered as suggestions while typing. */
export type Sugerencias = { origenes: string[]; destinos: string[] };

export type PerfilCliente = {
  domicilioOficinas: string | null;
  domicilioCargas: string | null;
  formaPago: string | null;
};

/** W4 / W4b / C7 → W5. Validated on the server (CU-024); errors come back per field. */
export function FormularioSolicitud({
  inicial,
  perfil,
  sugerencias,
  hoy,
}: {
  inicial: DatosIniciales;
  /** Present for a signed-in client (C7): their data was autocompleted (RQF-004). */
  perfil: PerfilCliente | null;
  sugerencias?: Sugerencias;
  hoy: string;
}) {
  const [estado, accion] = useActionState<EstadoSolicitud, FormData>(enviarSolicitud, {});
  const clave = useClaveFormulario(estado);
  const arriba = useRef<HTMLDivElement>(null);
  const formulario = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (estado.error || estado.resumen) arriba.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [estado]);

  // Without an account, the next request from this browser starts with the contact data already typed.
  useEffect(() => {
    const r = estado.resumen;
    if (r && !perfil) recordar(MEMORIA_CONTACTO, { personaContacto: r.personaContacto, empresa: r.empresa, email: r.email, telefono: r.telefono });
  }, [estado.resumen, perfil]);
  useRellenarRecordado(
    formulario,
    MEMORIA_CONTACTO,
    {
      "contacto.personaContacto": "personaContacto",
      "contacto.empresa": "empresa",
      "contacto.email": "email",
      "contacto.telefono": "telefono",
    },
    { activo: !perfil },
  );

  if (estado.resumen) return <SolicitudRecibida r={estado.resumen} />;

  const { errores, valores } = estado;
  const props = { errores, valores };
  const tipoElegido = valores?.tipoServicio ?? inicial.tipoServicio;

  return (
    <div ref={arriba} className="scroll-mt-24">
      {estado.error ? (
        <Aviso className="mb-5">
          <strong>No se ha podido enviar la solicitud.</strong> {estado.error.replace(/^No se ha podido enviar la solicitud\.\s*/, "")}
        </Aviso>
      ) : null}
      {perfil ? (
        <Aviso tipo="exito" className="mb-5 flex items-center gap-2">
          <Icono nombre="check" className="size-4" />
          Datos de su perfil autocompletados automáticamente. Revísalos antes de enviar.
        </Aviso>
      ) : null}

      <form ref={formulario} key={clave} action={accion} noValidate>
        <Tarjeta className="space-y-7">
          <fieldset>
            <legend className="text-lg font-bold">1. {perfil ? "Datos del cliente y contacto" : "Datos de contacto"}</legend>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Nombre y apellidos" nombre="contacto.personaContacto" error={errores?.["contacto.personaContacto"]}>
                <Entrada nombre="contacto.personaContacto" {...props} inicial={inicial.personaContacto} autoComplete="name" required />
              </Campo>
              <Campo etiqueta="Empresa / razón social" nombre="contacto.empresa" error={errores?.["contacto.empresa"]}>
                <Entrada nombre="contacto.empresa" {...props} inicial={inicial.empresa} autoComplete="organization" required />
              </Campo>
              <Campo etiqueta="Correo electrónico" nombre="contacto.email" error={errores?.["contacto.email"]} ayuda="Te enviaremos aquí la confirmación.">
                <Entrada nombre="contacto.email" type="email" {...props} inicial={inicial.email} autoComplete="email" required />
              </Campo>
              <Campo etiqueta="Teléfono (+34)" nombre="contacto.telefono" error={errores?.["contacto.telefono"]}>
                <Entrada nombre="contacto.telefono" type="tel" {...props} inicial={inicial.telefono} placeholder="+34 600 000 000" autoComplete="tel" required />
              </Campo>
              {perfil ? (
                <>
                  <DatoPerfil etiqueta="Domicilio de oficinas" valor={perfil.domicilioOficinas} />
                  <DatoPerfil etiqueta="Domicilio de cargas" valor={perfil.domicilioCargas} />
                  <DatoPerfil etiqueta="Forma de pago" valor={perfil.formaPago} />
                  <p className="self-end text-xs text-gris">
                    Estos datos se cambian en <Link href="/mi-cuenta" className="font-semibold text-marca hover:underline">Mi cuenta</Link>.
                  </p>
                </>
              ) : null}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-lg font-bold">2. Datos del porte</legend>
            <div className="mt-4">
              <p id="tipoServicio-etiqueta" className="text-xs font-medium text-gris">
                Tipo de servicio
              </p>
              <div role="radiogroup" aria-labelledby="tipoServicio-etiqueta" className="mt-1.5 grid gap-2 sm:grid-cols-3">
                {(Object.keys(ETIQUETA_SERVICIO) as TipoServicio[]).map((t) => (
                  <label
                    key={t}
                    className={cx(
                      "flex cursor-pointer items-center gap-2 rounded-boton border bg-white px-3 py-2.5 text-sm has-[:checked]:border-marca has-[:checked]:bg-marca-suave has-[:checked]:font-semibold",
                      errores?.tipoServicio ? "border-marca" : "border-borde",
                    )}
                  >
                    <input type="radio" name="tipoServicio" value={t} defaultChecked={tipoElegido === t} className="accent-marca" />
                    {ETIQUETA_SERVICIO[t]}
                  </label>
                ))}
              </div>
              {errores?.tipoServicio ? <p className="mt-1 text-xs font-medium text-marca">{errores.tipoServicio}</p> : null}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Origen de carga (recogida)" nombre="origen" error={errores?.origen}>
                <Entrada nombre="origen" {...props} inicial={inicial.origen} placeholder="Población y dirección de recogida" list={sugerencias?.origenes.length ? "origenes-anteriores" : undefined} autoComplete={sugerencias?.origenes.length ? "off" : undefined} required />
                <Opciones id="origenes-anteriores" valores={sugerencias?.origenes} />
              </Campo>
              <Campo etiqueta="Destino de carga (entrega)" nombre="destino" error={errores?.destino}>
                <Entrada nombre="destino" {...props} placeholder="Población y dirección de entrega" list={sugerencias?.destinos.length ? "destinos-anteriores" : undefined} autoComplete={sugerencias?.destinos.length ? "off" : undefined} required />
                <Opciones id="destinos-anteriores" valores={sugerencias?.destinos} />
              </Campo>
              <Campo etiqueta="Fecha de transporte" nombre="fechaTransporte" error={errores?.fechaTransporte}>
                <Entrada nombre="fechaTransporte" type="date" min={hoy} {...props} required />
              </Campo>
              <Campo etiqueta="Descripción de la mercancía" nombre="mercancia" error={errores?.mercancia} className="sm:row-span-2">
                <AreaTexto nombre="mercancia" {...props} placeholder="Tipo de mercancía, número de palés, peso aproximado…" required />
              </Campo>
            </div>
          </fieldset>

          <div>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                name="aceptaPrivacidad"
                defaultChecked={valores?.aceptaPrivacidad === "on"}
                aria-invalid={errores?.aceptaPrivacidad ? true : undefined}
                className="mt-0.5 size-4 accent-marca"
              />
              <span>
                Acepto la{" "}
                <Link href="/aviso-legal#privacidad" target="_blank" className="font-semibold text-marca underline">
                  política de privacidad
                </Link>{" "}
                y el tratamiento de mis datos para gestionar la solicitud (RGPD).
              </span>
            </label>
            {errores?.aceptaPrivacidad ? <p className="mt-1 text-xs font-medium text-marca">{errores.aceptaPrivacidad}</p> : null}
          </div>

          <BotonEnviar className="w-full py-3 text-base" pendiente="Enviando solicitud…">
            {perfil ? "Enviar solicitud de porte" : "Enviar solicitud"}
          </BotonEnviar>
        </Tarjeta>
      </form>
    </div>
  );
}

/** Native suggestions under a text field (nothing is shown until the user types or opens it). */
function Opciones({ id, valores }: { id: string; valores?: string[] }) {
  if (!valores?.length) return null;
  return (
    <datalist id={id}>
      {valores.map((v) => (
        <option key={v} value={v} />
      ))}
    </datalist>
  );
}

function DatoPerfil({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-gris">{etiqueta}</span>
      <span className="rounded-boton border border-borde bg-fondo-alt px-3 py-2.5 text-sm text-tinta-suave">{valor || "—"}</span>
    </div>
  );
}

/** W5 Solicitud recibida — shown only after the request is saved (RQF-007). */
function SolicitudRecibida({ r }: { r: ResumenSolicitud }) {
  const filas: [string, string][] = [
    ["Contacto", `${r.personaContacto} · ${r.empresa}`],
    ["Teléfono", r.telefono],
    ["Tipo de servicio", ETIQUETA_SERVICIO[r.tipoServicio]],
    ["Origen → destino", `${r.origen} → ${r.destino}`],
    ["Fecha de transporte", fecha(r.fechaTransporte)],
    ["Mercancía", r.mercancia],
  ];
  return (
    <Tarjeta className="mx-auto max-w-xl text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-green-600 text-white">
        <Icono nombre="check" className="size-7" strokeWidth={3} />
      </span>
      <h2 className="mt-4 text-2xl font-bold">Solicitud recibida</h2>
      <p className="mt-2 text-sm text-tinta-suave">
        Hemos registrado tu solicitud. Te hemos enviado un correo de confirmación a <strong className="text-tinta">{r.email}</strong>.
      </p>
      <InsigniaEstado estado="PENDIENTE" className="mt-3" />
      <div className="mt-5 rounded-tarjeta border border-borde p-4 text-left">
        <h3 className="font-bold">Porte {r.codigo}</h3>
        <dl className="mt-2 divide-y divide-borde text-sm">
          {filas.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[9rem_1fr] gap-2 py-2">
              <dt className="text-gris">{k}</dt>
              <dd className="break-words">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-4 text-sm text-tinta-suave">Tráfico revisará tu solicitud y te avisaremos por correo de cada cambio de estado.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link href="/" className={boton.primario}>
          Volver al inicio
        </Link>
        {r.conCuenta ? (
          <Link href={`/mis-portes/${r.porteId}`} className={boton.secundario}>
            Ver el porte en Mis portes
          </Link>
        ) : (
          <Link href={`/crear-cuenta?email=${encodeURIComponent(r.email)}${r.vinculo ? `&vincular=${r.vinculo}` : ""}`} className={boton.secundario}>
            Crear cuenta para seguir mis portes
          </Link>
        )}
      </div>
    </Tarjeta>
  );
}
