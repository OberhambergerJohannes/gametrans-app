"use client";

import { useActionState } from "react";
import { ESTADO_INICIAL } from "@/lib/formularios";
import { guardarContenido } from "@/modules/contenidos/acciones";
import { guardarTransportista } from "@/modules/documentos/acciones";
import { BotonEnviar, useClaveFormulario } from "./cliente";
import { AreaTexto, Aviso, Campo, Entrada } from "./ui";

export type DatosTransportista = { id?: number; nombre: string; cif: string; telefono: string | null; email: string; domicilio: string | null };

/** RQI-002 Transportista: add or edit. */
export function FormularioTransportista({ t }: { t?: DatosTransportista }) {
  const [estado, accion] = useActionState(guardarTransportista, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  const e = estado.errores;
  const v = estado.valores;
  return (
    <form key={clave} action={accion} className="grid gap-3 sm:grid-cols-2" noValidate>
      {estado.error ? <Aviso className="sm:col-span-2">{estado.error}</Aviso> : null}
      {estado.ok ? <Aviso tipo="exito" className="sm:col-span-2">{estado.mensaje}</Aviso> : null}
      {t?.id ? <input type="hidden" name="id" value={t.id} /> : null}
      <Campo etiqueta="Nombre o razón social" nombre={`nombre-${t?.id ?? "nuevo"}`} error={e?.nombre}>
        <Entrada nombre="nombre" id={`nombre-${t?.id ?? "nuevo"}`} errores={e} valores={v} inicial={t?.nombre} />
      </Campo>
      <Campo etiqueta="CIF / NIF" nombre={`cif-${t?.id ?? "nuevo"}`} error={e?.cif}>
        <Entrada nombre="cif" id={`cif-${t?.id ?? "nuevo"}`} errores={e} valores={v} inicial={t?.cif} />
      </Campo>
      <Campo etiqueta="Correo para las órdenes" nombre={`email-${t?.id ?? "nuevo"}`} error={e?.email}>
        <Entrada nombre="email" id={`email-${t?.id ?? "nuevo"}`} type="email" errores={e} valores={v} inicial={t?.email} />
      </Campo>
      <Campo etiqueta="Teléfono" nombre={`telefono-${t?.id ?? "nuevo"}`} error={e?.telefono}>
        <Entrada nombre="telefono" id={`telefono-${t?.id ?? "nuevo"}`} type="tel" errores={e} valores={v} inicial={t?.telefono} />
      </Campo>
      <Campo etiqueta="Domicilio" nombre={`domicilio-${t?.id ?? "nuevo"}`} error={e?.domicilio} className="sm:col-span-2">
        <Entrada nombre="domicilio" id={`domicilio-${t?.id ?? "nuevo"}`} errores={e} valores={v} inicial={t?.domicilio} />
      </Campo>
      <div className="sm:col-span-2">
        <BotonEnviar variante={t ? "secundario" : "primario"} pendiente="Guardando…">
          {t ? "Guardar cambios" : "Añadir transportista"}
        </BotonEnviar>
      </div>
    </form>
  );
}

export type CampoContenido = { nombre: string; etiqueta: string; valor: string; largo?: boolean; ayuda?: string };

/** CU-015 / RQNF-022: one section of the public website, published on save. */
export function FormularioContenido({ clave, campos }: { clave: string; campos: CampoContenido[] }) {
  const [estado, accion] = useActionState(guardarContenido, ESTADO_INICIAL);
  const claveFormulario = useClaveFormulario(estado);
  const e = estado.errores;
  const v = estado.valores;
  return (
    <form key={claveFormulario} action={accion} className="space-y-4" noValidate>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      {estado.ok ? <Aviso tipo="exito">{estado.mensaje}</Aviso> : null}
      <input type="hidden" name="clave" value={clave} />
      {campos.map((c) => (
        <Campo key={c.nombre} etiqueta={c.etiqueta} nombre={`${clave}-${c.nombre}`} error={e?.[c.nombre]} ayuda={c.ayuda}>
          {c.largo ? (
            <AreaTexto nombre={c.nombre} id={`${clave}-${c.nombre}`} errores={e} valores={v} inicial={c.valor} className="min-h-32" />
          ) : (
            <Entrada nombre={c.nombre} id={`${clave}-${c.nombre}`} errores={e} valores={v} inicial={c.valor} />
          )}
        </Campo>
      ))}
      <BotonEnviar pendiente="Publicando…">Publicar cambios</BotonEnviar>
    </form>
  );
}
