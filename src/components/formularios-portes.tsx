"use client";

import { useActionState, useState } from "react";
import { ESTADO_INICIAL } from "@/lib/formularios";
import { ETIQUETA_ESTADO, TRANSICIONES, type EstadoPorte } from "@/modules/portes/codigos";
import { actualizarEstado, eliminarPorte, revisarSolicitud } from "@/modules/portes/gestion";
import { BotonEnviar, CerrarDialogo, Dialogo, useClaveFormulario } from "./cliente";
import { Icono } from "./iconos";
import { AreaTexto, Aviso, boton, Campo, cx, entrada, selector } from "./ui";

/** G3c «Eliminar solicitud» — CU-006: explicit confirmation (REGN-005) and a notice to the client (CU-026). */
export function EliminarPorte({ porteId, codigo, compacto = false }: { porteId: number; codigo: string; compacto?: boolean }) {
  const [estado, accion] = useActionState(eliminarPorte, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  return (
    <Dialogo
      titulo={`Eliminar la solicitud ${codigo}`}
      claseBoton={compacto ? "rounded p-1.5 text-tinta-suave hover:bg-marca-suave hover:text-marca" : cx(boton.secundario, "py-2")}
      boton={
        compacto ? (
          <>
            <Icono nombre="papelera" className="size-5" />
            <span className="sr-only">Eliminar {codigo}</span>
          </>
        ) : (
          <>
            <Icono nombre="papelera" className="size-4" />
            Eliminar solicitud
          </>
        )
      }
    >
      <form key={clave} action={accion} className="space-y-4">
        <span className="grid size-12 place-items-center rounded-full bg-marca-suave text-marca">
          <Icono nombre="papelera" className="size-6" />
        </span>
        <h2 className="font-display text-xl font-semibold">¿Eliminar la solicitud {codigo}?</h2>
        <p className="text-sm text-tinta-suave">
          El porte pasa a <strong>Cancelado</strong> y desaparece de las listas de trabajo. Su historial se conserva y el cliente recibe un correo con el motivo.
        </p>
        {estado.error ? <Aviso>{estado.error}</Aviso> : null}
        <input type="hidden" name="porteId" value={porteId} />
        <input type="hidden" name="confirmar" value="si" />
        <Campo etiqueta="Motivo para el cliente (opcional)" nombre={`motivo-${porteId}`}>
          <textarea id={`motivo-${porteId}`} name="motivo" maxLength={1000} className={cx(entrada, "min-h-20")} placeholder="Solicitud duplicada: ya la gestionamos con el número…" />
        </Campo>
        <div className="flex justify-end gap-3">
          <CerrarDialogo className={boton.neutro}>Cancelar</CerrarDialogo>
          <BotonEnviar pendiente="Eliminando…">Eliminar y avisar</BotonEnviar>
        </div>
      </form>
    </Dialogo>
  );
}

/** G1 «Revisar solicitud» — decision Aceptar / Rechazar with the comment for the client. */
export function FormularioRevision({ porteId }: { porteId: number }) {
  const [estado, accion] = useActionState(revisarSolicitud, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  const [decision, setDecision] = useState(estado.valores?.decision ?? "aceptar");
  const opcion = (valor: "aceptar" | "rechazar", titulo: string, texto: string, icono: "check" | "cerrar") => (
    <label
      className={cx(
        "flex cursor-pointer gap-3 rounded-tarjeta border-2 p-4 transition",
        decision === valor ? "border-marca bg-marca-suave" : "border-borde bg-white hover:border-gray-300",
      )}
    >
      <Icono nombre={icono} className={cx("mt-0.5 size-5 shrink-0", decision === valor ? "text-marca" : "text-tinta-suave")} />
      <span className="flex-1">
        <span className="block font-semibold">{titulo}</span>
        <span className="mt-1 block text-sm text-tinta-suave">{texto}</span>
      </span>
      <input type="radio" name="decision" value={valor} checked={decision === valor} onChange={() => setDecision(valor)} className="mt-1 size-4 accent-marca" />
    </label>
  );
  return (
    <form key={clave} action={accion} className="space-y-4" noValidate>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      <input type="hidden" name="porteId" value={porteId} />
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Decisión</legend>
        {opcion("aceptar", "Aceptar", "El porte pasa a «En progreso» y el cliente recibe un correo con tu comentario.", "check")}
        {opcion("rechazar", "Rechazar", "Tendrás que escribir el motivo. Se envía al cliente por correo y el porte queda cancelado.", "cerrar")}
      </fieldset>
      <Campo
        etiqueta={decision === "rechazar" ? "Motivo del rechazo" : "Comentario para el cliente"}
        nombre="comentario"
        error={estado.errores?.comentario}
        ayuda="Se incluye en el correo de cambio de estado."
      >
        <AreaTexto
          nombre="comentario"
          errores={estado.errores}
          valores={estado.valores}
          maxLength={2000}
          placeholder={decision === "rechazar" ? "No tenemos camiones disponibles para esa fecha…" : "Recogemos el 14/11 por la mañana. El chófer llamará 30 minutos antes."}
        />
      </Campo>
      <div className="flex justify-end">
        <BotonEnviar pendiente="Guardando…">
          {decision === "rechazar" ? "Rechazar y avisar al cliente" : "Guardar y avisar al cliente"}
          <Icono nombre="enviar" className="size-4" />
        </BotonEnviar>
      </div>
    </form>
  );
}

/** G1 «Actualizar estado» — CU-004 / CU-007 / CU-009. */
export function FormularioEstado({ porteId, actual }: { porteId: number; actual: EstadoPorte }) {
  const [estado, accion] = useActionState(actualizarEstado, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  const posibles = TRANSICIONES[actual].filter((e) => e !== "CANCELADO");
  const [nuevo, setNuevo] = useState<EstadoPorte | "">((estado.valores?.estado as EstadoPorte) ?? posibles[0] ?? "");
  const avisar = estado.valores ? estado.valores.avisar === "on" : true;
  const incidencia = nuevo === "INCIDENTADO" || actual === "INCIDENTADO";

  if (posibles.length === 0) {
    return (
      <p className="text-sm text-tinta-suave">
        Un porte {ETIQUETA_ESTADO[actual].toLowerCase()} ya no cambia de estado. Su historial queda guardado.
      </p>
    );
  }
  return (
    <form key={clave} action={accion} className="space-y-4" noValidate>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      {estado.ok ? <Aviso tipo="exito">{estado.mensaje}</Aviso> : null}
      <input type="hidden" name="porteId" value={porteId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Estado actual" nombre="estado-actual">
          <input id="estado-actual" value={ETIQUETA_ESTADO[actual]} readOnly className={cx(entrada, "text-tinta-suave")} />
        </Campo>
        <Campo etiqueta="Nuevo estado" nombre="estado" error={estado.errores?.estado}>
          <select id="estado" name="estado" value={nuevo} onChange={(e) => setNuevo(e.target.value as EstadoPorte)} className={selector}>
            {posibles.map((e) => (
              <option key={e} value={e}>
                {ETIQUETA_ESTADO[e]}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <Campo
        etiqueta={incidencia ? (nuevo === "INCIDENTADO" ? "Qué ha pasado (obligatorio)" : "Cómo se ha resuelto (obligatorio)") : "Comentario para el cliente"}
        nombre="comentario"
        error={estado.errores?.comentario}
      >
        <AreaTexto nombre="comentario" errores={estado.errores} valores={estado.valores} maxLength={2000} />
      </Campo>
      <label className="flex items-center gap-3 text-[15px]">
        <input type="checkbox" name="avisar" defaultChecked={avisar} disabled={incidencia} className="size-5 accent-marca" />
        Enviar correo al cliente con el nuevo estado y el comentario
        {incidencia ? <input type="hidden" name="avisar" value="on" /> : null}
      </label>
      {incidencia ? <p className="-mt-2 text-xs text-gris">Las incidencias y su resolución se comunican siempre al cliente.</p> : null}
      {nuevo === "COMPLETADO" ? (
        <div className="flex gap-3 rounded-tarjeta bg-blue-50 p-4 text-sm">
          <Icono nombre="estrella" className="mt-0.5 size-5 shrink-0 text-info" />
          <div>
            <p className="font-semibold text-info">Al marcarlo como completado</p>
            <p className="mt-0.5">El sistema enviará al cliente el enlace a la encuesta de satisfacción.</p>
          </div>
        </div>
      ) : null}
      <div className="flex justify-end">
        <BotonEnviar pendiente="Guardando…">
          <Icono nombre="check" className="size-4" />
          Guardar cambio de estado
        </BotonEnviar>
      </div>
    </form>
  );
}
