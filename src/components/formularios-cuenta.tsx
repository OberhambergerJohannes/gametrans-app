"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { ESTADO_INICIAL } from "@/lib/formularios";
import {
  crearCuenta,
  guardarNuevaContrasena,
  iniciarSesion,
  solicitarRecuperacion,
} from "@/modules/usuarios/acciones";
import { BotonEnviar, MEMORIA_CONTACTO, MEMORIA_EMAIL_ACCESO, recordar, useClaveFormulario, useRellenarRecordado } from "./cliente";
import { Aviso, Campo, Entrada } from "./ui";

/** C1 Iniciar sesión */
export function FormularioAcceso({ siguiente }: { siguiente?: string }) {
  const [estado, accion] = useActionState(iniciarSesion, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  const { errores, valores } = estado;
  return (
    <form key={clave} action={accion} className="space-y-4" noValidate>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      <input type="hidden" name="siguiente" value={siguiente ?? ""} />
      <Campo etiqueta="Correo electrónico" nombre="email" error={errores?.email}>
        <Entrada
          nombre="email"
          type="email"
          autoComplete="email"
          errores={errores}
          valores={valores}
          onChange={(x) => recordar(MEMORIA_EMAIL_ACCESO, { email: x.target.value.trim() }, true)}
          required
          autoFocus
        />
      </Campo>
      <Campo etiqueta="Contraseña" nombre="contrasena" error={errores?.contrasena}>
        <Entrada nombre="contrasena" type="password" autoComplete="current-password" errores={errores} required />
      </Campo>
      <BotonEnviar className="w-full" pendiente="Entrando…">
        Entrar
      </BotonEnviar>
      <p className="text-center text-sm">
        <Link href="/recuperar-contrasena" className="font-medium text-marca hover:underline">
          ¿Has olvidado tu contraseña?
        </Link>
      </p>
      <p className="text-center text-sm text-tinta-suave">
        ¿Aún no tienes cuenta?{" "}
        <Link href="/crear-cuenta" className="font-bold text-marca hover:underline">
          Crear cuenta
        </Link>
      </p>
    </form>
  );
}

/** C2 Crear cuenta — RQI-007 + RQI-001. */
export function FormularioRegistro({ email, vincular }: { email?: string; vincular?: string }) {
  const [estado, accion] = useActionState(crearCuenta, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  const formulario = useRef<HTMLFormElement>(null);
  // Coming from a request sent without an account: reuse what was typed there.
  useRellenarRecordado(formulario, MEMORIA_CONTACTO, { email: "email", nombre: "empresa", telefono: "telefono" });
  const { errores, valores } = estado;
  const p = { errores, valores };
  return (
    <form ref={formulario} key={clave} action={accion} className="space-y-6" noValidate>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      {vincular ? (
        <Aviso tipo="info">Al crear la cuenta, las solicitudes que acabas de enviar aparecerán en «Mis portes».</Aviso>
      ) : null}
      <input type="hidden" name="vincular" value={vincular ?? ""} />
      <fieldset>
        <legend className="font-bold">Datos de acceso</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre de usuario" nombre="nombreUsuario" error={errores?.nombreUsuario}>
            <Entrada nombre="nombreUsuario" autoComplete="username" {...p} required />
          </Campo>
          <Campo etiqueta="Correo electrónico" nombre="email" error={errores?.email}>
            <Entrada nombre="email" type="email" autoComplete="email" {...p} inicial={email} required />
          </Campo>
          <Campo etiqueta="Contraseña" nombre="contrasena" error={errores?.contrasena} ayuda="Mínimo 8 caracteres.">
            <Entrada nombre="contrasena" type="password" autoComplete="new-password" errores={errores} required minLength={8} />
          </Campo>
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-bold">Datos del cliente</legend>
        <p className="text-xs text-gris">Se usan para autocompletar tus solicitudes de porte.</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre / razón social" nombre="nombre" error={errores?.nombre}>
            <Entrada nombre="nombre" autoComplete="organization" {...p} required />
          </Campo>
          <Campo etiqueta="Teléfono (+34)" nombre="telefono" error={errores?.telefono}>
            <Entrada nombre="telefono" type="tel" autoComplete="tel" placeholder="+34 600 000 000" {...p} required />
          </Campo>
          <Campo etiqueta="Domicilio de oficinas" nombre="domicilioOficinas" error={errores?.domicilioOficinas}>
            <Entrada nombre="domicilioOficinas" autoComplete="street-address" {...p} />
          </Campo>
          <Campo etiqueta="Domicilio de cargas" nombre="domicilioCargas" error={errores?.domicilioCargas}>
            <Entrada nombre="domicilioCargas" {...p} />
          </Campo>
          <Campo etiqueta="Forma de pago" nombre="formaPago" error={errores?.formaPago}>
            <Entrada nombre="formaPago" placeholder="Transferencia, pagaré a 60 días…" {...p} />
          </Campo>
        </div>
      </fieldset>
      <div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="aceptaPrivacidad" defaultChecked={valores?.aceptaPrivacidad === "on"} className="mt-0.5 size-4 accent-marca" />
          <span>
            Acepto la{" "}
            <Link href="/aviso-legal#privacidad" target="_blank" className="font-semibold text-marca underline">
              política de privacidad
            </Link>
          </span>
        </label>
        {errores?.aceptaPrivacidad ? <p className="mt-1 text-xs font-medium text-marca">{errores.aceptaPrivacidad}</p> : null}
      </div>
      <BotonEnviar className="w-full" pendiente="Creando la cuenta…">
        Crear cuenta
      </BotonEnviar>
      <p className="text-center text-sm text-tinta-suave">
        ¿Ya tienes cuenta?{" "}
        <Link href="/acceder" className="font-bold text-marca hover:underline">
          Iniciar sesión
        </Link>
      </p>
    </form>
  );
}

/** C3 paso 1 */
export function FormularioRecuperar() {
  const [estado, accion] = useActionState(solicitarRecuperacion, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  const formulario = useRef<HTMLFormElement>(null);
  // The email typed on «Iniciar sesión» before clicking «¿Has olvidado tu contraseña?».
  useRellenarRecordado(formulario, MEMORIA_EMAIL_ACCESO, { email: "email" }, { sesion: true });
  return (
    <form ref={formulario} key={clave} action={accion} className="space-y-4" noValidate>
      <Campo etiqueta="Correo electrónico" nombre="email" error={estado.errores?.email}>
        <Entrada nombre="email" type="email" autoComplete="email" errores={estado.errores} valores={estado.valores} required />
      </Campo>
      <BotonEnviar className="w-full" pendiente="Enviando…">
        Enviar enlace
      </BotonEnviar>
      {estado.ok ? <Aviso tipo="exito">{estado.mensaje}</Aviso> : null}
    </form>
  );
}

/** C3 paso 2 (desde el enlace del correo) */
export function FormularioNuevaContrasena() {
  const [estado, accion] = useActionState(guardarNuevaContrasena, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  const { errores } = estado;
  return (
    <form key={clave} action={accion} className="space-y-4" noValidate>
      {estado.error ? (
        <Aviso>
          {estado.error}{" "}
          <Link href="/recuperar-contrasena" className="font-semibold underline">
            Pedir otro enlace
          </Link>
        </Aviso>
      ) : null}
      <Campo etiqueta="Nueva contraseña" nombre="nueva" error={errores?.nueva} ayuda="Mínimo 8 caracteres.">
        <Entrada nombre="nueva" type="password" autoComplete="new-password" errores={errores} required minLength={8} />
      </Campo>
      <Campo etiqueta="Confirmar nueva contraseña" nombre="confirmacion" error={errores?.confirmacion}>
        <Entrada nombre="confirmacion" type="password" autoComplete="new-password" errores={errores} required />
      </Campo>
      <BotonEnviar className="w-full" pendiente="Guardando…">
        Guardar y entrar
      </BotonEnviar>
    </form>
  );
}
