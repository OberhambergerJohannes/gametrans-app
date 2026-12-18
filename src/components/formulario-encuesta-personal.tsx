"use client";

import { useActionState } from "react";
import { ESTADO_INICIAL } from "@/lib/formularios";
import { registrarEncuestaPersonal } from "@/modules/encuestas/acciones";
import { BotonEnviar, useClaveFormulario } from "./cliente";
import { AreaTexto, Aviso, Campo, selector } from "./ui";

/** G4 «Anotar encuesta»: an answer given by phone or in person. */
export function FormularioEncuestaPersonal({ opciones }: { opciones: { valor: string; etiqueta: string }[] }) {
  const [estado, accion] = useActionState(registrarEncuestaPersonal, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  const e = estado.errores;
  if (opciones.length === 0) return <p className="text-sm text-gris">Todos los portes completados tienen ya su encuesta.</p>;
  return (
    <form key={clave} action={accion} className="grid gap-4 md:grid-cols-[1.4fr_10rem_1fr_auto] md:items-start" noValidate>
      {estado.error ? <Aviso className="md:col-span-4">{estado.error}</Aviso> : null}
      {estado.ok ? <Aviso tipo="exito" className="md:col-span-4">{estado.mensaje}</Aviso> : null}
      <Campo etiqueta="Porte y cliente" nombre="porteCliente" error={e?.porteCliente}>
        <select id="porteCliente" name="porteCliente" defaultValue={estado.valores?.porteCliente ?? ""} className={selector}>
          <option value="">Elige…</option>
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.etiqueta}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Valoración" nombre="valoracion" error={e?.valoracion}>
        <select id="valoracion" name="valoracion" defaultValue={estado.valores?.valoracion ?? ""} className={selector}>
          <option value="">–</option>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {"★".repeat(n)} ({n})
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Comentario (opcional)" nombre="comentario" error={e?.comentario}>
        <AreaTexto nombre="comentario" errores={e} valores={estado.valores} className="min-h-11" rows={1} />
      </Campo>
      <BotonEnviar className="md:mt-5" pendiente="Guardando…">
        Anotar
      </BotonEnviar>
    </form>
  );
}
