"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ESTADO_INICIAL } from "@/lib/formularios";
import { cambiarContrasena, guardarPerfil } from "@/modules/usuarios/acciones";
import { BotonEnviar, useClaveFormulario } from "./cliente";
import { Icono } from "./iconos";
import { Aviso, boton, Campo, cx, Entrada, entrada, Tarjeta, TituloTarjeta } from "./ui";

export type Perfil = {
  nombreUsuario: string;
  email: string;
  personaContacto: string | null;
  telefono: string;
  nombre: string;
  cif: string | null;
  domicilioOficinas: string | null;
  domicilioCargas: string | null;
  formaPago: string | null;
  avisoCorreo: boolean;
  avisoSms: boolean;
  avisoEncuesta: boolean;
};

function Casilla({ nombre, inicial, children, ayuda }: { nombre: string; inicial: boolean; children: React.ReactNode; ayuda?: string }) {
  return (
    <label className="flex items-start gap-3 text-[15px]">
      <input type="checkbox" name={nombre} defaultChecked={inicial} className="mt-0.5 size-5 shrink-0 accent-marca" />
      <span>
        {children}
        {ayuda ? <span className="block text-xs text-gris">{ayuda}</span> : null}
      </span>
    </label>
  );
}

/** C8 «Mi cuenta» — CU-012: personal data, company data used to autocomplete requests, notifications. */
export function FormularioPerfil({ perfil }: { perfil: Perfil }) {
  const [estado, accion] = useActionState(guardarPerfil, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  const { errores, valores } = estado;
  const v = valores ?? undefined;
  const marcado = (k: "avisoCorreo" | "avisoSms" | "avisoEncuesta") => (v ? v[k] === "on" : perfil[k]);
  return (
    <form key={clave} action={accion} className="space-y-6" noValidate>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      {estado.ok ? <Aviso tipo="exito">{estado.mensaje}</Aviso> : null}

      <Tarjeta>
        <TituloTarjeta icono="usuario">Datos personales</TituloTarjeta>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre y apellidos" nombre="personaContacto" error={errores?.personaContacto}>
            <Entrada nombre="personaContacto" autoComplete="name" errores={errores} valores={v} inicial={perfil.personaContacto} />
          </Campo>
          <Campo etiqueta="Teléfono" nombre="telefono" error={errores?.telefono}>
            <Entrada nombre="telefono" type="tel" autoComplete="tel" errores={errores} valores={v} inicial={perfil.telefono} />
          </Campo>
          <Campo etiqueta="Correo electrónico" nombre="email" ayuda="Es también tu usuario para entrar. Para cambiarlo, escríbenos." className="sm:col-span-2">
            <input id="email" value={perfil.email} readOnly className={cx(entrada, "cursor-not-allowed text-gris")} />
          </Campo>
          <Campo etiqueta="Nombre de usuario" nombre="nombreUsuario" error={errores?.nombreUsuario}>
            <Entrada nombre="nombreUsuario" autoComplete="username" errores={errores} valores={v} inicial={perfil.nombreUsuario} />
          </Campo>
        </div>
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono="documento">Empresa</TituloTarjeta>
        <p className="-mt-2 mb-4 text-sm text-gris">Estos datos se usan para rellenar tus solicitudes y aparecen en las órdenes de carga.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Empresa o razón social" nombre="nombre" error={errores?.nombre}>
            <Entrada nombre="nombre" autoComplete="organization" errores={errores} valores={v} inicial={perfil.nombre} />
          </Campo>
          <Campo etiqueta="CIF" nombre="cif" error={errores?.cif}>
            <Entrada nombre="cif" errores={errores} valores={v} inicial={perfil.cif} />
          </Campo>
          <Campo etiqueta="Dirección de las oficinas" nombre="domicilioOficinas" error={errores?.domicilioOficinas} className="sm:col-span-2">
            <Entrada nombre="domicilioOficinas" autoComplete="street-address" errores={errores} valores={v} inicial={perfil.domicilioOficinas} />
          </Campo>
          <Campo etiqueta="Dirección habitual de carga" nombre="domicilioCargas" error={errores?.domicilioCargas} ayuda="Se propone como origen al solicitar un porte.">
            <Entrada nombre="domicilioCargas" errores={errores} valores={v} inicial={perfil.domicilioCargas} />
          </Campo>
          <Campo etiqueta="Forma de pago" nombre="formaPago" error={errores?.formaPago}>
            <Entrada nombre="formaPago" errores={errores} valores={v} inicial={perfil.formaPago} placeholder="Transferencia a 30 días" />
          </Campo>
        </div>
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono="campana">Avisos</TituloTarjeta>
        <div className="space-y-3">
          <Casilla nombre="avisoCorreo" inicial={marcado("avisoCorreo")} ayuda="Las incidencias y cancelaciones se avisan siempre.">
            Correo cuando recibís mi solicitud y en cada cambio de estado
          </Casilla>
          <Casilla nombre="avisoSms" inicial={marcado("avisoSms")} ayuda="Guardamos tu preferencia; el envío de SMS se activará próximamente.">
            SMS cuando mi porte va de camino
          </Casilla>
          <Casilla nombre="avisoEncuesta" inicial={marcado("avisoEncuesta")}>
            Encuesta de satisfacción al terminar cada porte
          </Casilla>
        </div>
      </Tarjeta>

      <div className="flex flex-wrap items-center justify-end gap-4">
        <Link href="/mis-portes" className="text-sm font-semibold hover:text-marca">
          Descartar
        </Link>
        <BotonEnviar pendiente="Guardando…">Guardar cambios</BotonEnviar>
      </div>
    </form>
  );
}

/** C8 «Contraseña»: asks for the current one before changing it. */
export function FormularioContrasena() {
  const [estado, accion] = useActionState(cambiarContrasena, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  return (
    <Tarjeta>
      <TituloTarjeta icono="candado">Contraseña</TituloTarjeta>
      <details className="group" open={Boolean(estado.errores || estado.error)}>
        <summary className={cx(boton.secundario, "w-fit cursor-pointer list-none py-1.5 [&::-webkit-details-marker]:hidden")}>
          Cambiar contraseña
        </summary>
        <p className="mt-3 text-sm text-gris">Te pedimos la contraseña actual para cambiarla.</p>
        <form key={clave} action={accion} className="mt-4 grid gap-4 sm:grid-cols-2" noValidate>
          {estado.error ? <Aviso className="sm:col-span-2">{estado.error}</Aviso> : null}
          <Campo etiqueta="Contraseña actual" nombre="actual" error={estado.errores?.actual}>
            <Entrada nombre="actual" type="password" autoComplete="current-password" errores={estado.errores} />
          </Campo>
          <Campo etiqueta="Nueva contraseña" nombre="nueva" error={estado.errores?.nueva} ayuda="Al menos 8 caracteres.">
            <Entrada nombre="nueva" type="password" autoComplete="new-password" errores={estado.errores} />
          </Campo>
          <div className="sm:col-span-2">
            <BotonEnviar variante="secundario" pendiente="Cambiando…">
              Guardar nueva contraseña
            </BotonEnviar>
          </div>
        </form>
      </details>
      {estado.ok ? (
        <p className="mt-3 flex items-center gap-2 text-sm font-medium text-green-700">
          <Icono nombre="check" className="size-4" /> {estado.mensaje}
        </p>
      ) : null}
    </Tarjeta>
  );
}
