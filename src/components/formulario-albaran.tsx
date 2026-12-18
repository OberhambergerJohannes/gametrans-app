"use client";

import { useActionState, useState } from "react";
import { ESTADO_INICIAL } from "@/lib/formularios";
import { registrarAlbaran } from "@/modules/documentos/acciones";
import { BotonEnviar, useClaveFormulario } from "./cliente";
import { Icono } from "./iconos";
import { AreaTexto, Aviso, Campo, cx, Entrada, selector } from "./ui";

type Orden = { id: number; etiqueta: string; participantes: string; conAlbaran: boolean };

/** G7 «Registrar albarán» — CU-017: scanned copy (optional), date, load order and participants. */
export function FormularioAlbaran({ ordenes, ordenInicial, hoy }: { ordenes: Orden[]; ordenInicial?: number; hoy: string }) {
  const [estado, accion] = useActionState(registrarAlbaran, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  const e = estado.errores;
  const v = estado.valores;
  const [ordenId, setOrdenId] = useState(v?.ordenId ?? (ordenInicial ? String(ordenInicial) : ""));
  const orden = ordenes.find((o) => String(o.id) === ordenId);
  const [participantes, setParticipantes] = useState(v?.["albaran.participantes"] ?? orden?.participantes ?? "");
  const [archivo, setArchivo] = useState<string | null>(null);

  return (
    <form key={clave} action={accion} className="space-y-4" noValidate>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      {estado.ok ? <Aviso tipo="exito">{estado.mensaje}</Aviso> : null}
      <label
        className={cx(
          "flex cursor-pointer flex-col items-center gap-2 rounded-tarjeta border-2 border-dashed p-6 text-center text-sm transition",
          e?.["albaran.archivo"] ? "border-marca bg-marca-suave" : "border-borde bg-fondo-alt hover:border-gray-400",
        )}
      >
        <Icono nombre="subir" className="size-7 text-tinta-suave" />
        <span className="text-tinta-suave">{archivo ?? "Arrastra aquí el albarán escaneado o haz una foto desde el móvil"}</span>
        <span className="text-xs text-gris">PDF, JPG o PNG · máximo 10 MB · opcional</span>
        <input
          type="file"
          name="albaran.archivo"
          accept="application/pdf,image/jpeg,image/png"
          capture="environment"
          className="sr-only"
          onChange={(x) => setArchivo(x.target.files?.[0]?.name ?? null)}
        />
      </label>
      {e?.["albaran.archivo"] ? <p className="-mt-2 text-xs font-medium text-marca">{e["albaran.archivo"]}</p> : null}

      <Campo etiqueta="Orden de carga" nombre="ordenId" error={e?.ordenId} ayuda="El cliente se toma de la orden de carga.">
        <select
          id="ordenId"
          name="ordenId"
          value={ordenId}
          onChange={(x) => {
            setOrdenId(x.target.value);
            setParticipantes(ordenes.find((o) => String(o.id) === x.target.value)?.participantes ?? "");
          }}
          className={selector}
        >
          <option value="">Elige una orden…</option>
          {ordenes.map((o) => (
            <option key={o.id} value={o.id}>
              {o.etiqueta}
              {o.conAlbaran ? " (ya tiene albarán)" : ""}
            </option>
          ))}
        </select>
      </Campo>
      {orden?.conAlbaran ? <p className="-mt-2 text-xs text-amber-800">Esta orden ya tiene albarán: al guardar se sustituye.</p> : null}
      <Campo etiqueta="Fecha de entrega" nombre="albaran.fecha" error={e?.["albaran.fecha"]}>
        <Entrada nombre="albaran.fecha" type="date" errores={e} valores={v} inicial={hoy} />
      </Campo>
      <Campo etiqueta="Participantes" nombre="albaran.participantes" error={e?.["albaran.participantes"]}>
        <textarea
          id="albaran.participantes"
          name="albaran.participantes"
          value={participantes}
          onChange={(x) => setParticipantes(x.target.value)}
          className="w-full rounded-boton border border-borde bg-fondo-alt px-3 py-2.5 text-sm focus:border-marca focus:bg-white focus:outline-none"
          rows={2}
        />
      </Campo>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-tinta-suave">Mercancía y destinatario (si difieren de la orden)</summary>
        <div className="mt-3 space-y-3">
          <Campo etiqueta="Mercancía entregada" nombre="albaran.mercancia" error={e?.["albaran.mercancia"]}>
            <Entrada nombre="albaran.mercancia" errores={e} valores={v} />
          </Campo>
          <Campo etiqueta="Destinatario" nombre="albaran.destinatario" error={e?.["albaran.destinatario"]}>
            <AreaTexto nombre="albaran.destinatario" errores={e} valores={v} className="min-h-12" />
          </Campo>
        </div>
      </details>
      <BotonEnviar pendiente="Guardando…">
        <Icono nombre="check" className="size-4" />
        Guardar albarán
      </BotonEnviar>
    </form>
  );
}
