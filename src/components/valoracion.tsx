"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ESTADO_INICIAL } from "@/lib/formularios";
import { enviarValoracion } from "@/modules/encuestas/acciones";
import { BotonEnviar, useClaveFormulario } from "./cliente";
import { Icono } from "./iconos";
import { Aviso, AreaTexto, cx } from "./ui";

export const TEXTO_NOTA = ["", "Muy malo", "Malo", "Normal", "Muy bueno", "Excelente"] as const;

/** E1a / E1b «Tu valoración»: 1–5 stars (REST-002) and an optional comment. */
export function FormularioValoracion({ porteId, token, volver }: { porteId: number; token?: string; volver: string }) {
  const [estado, accion] = useActionState(enviarValoracion, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  const [nota, setNota] = useState(Number(estado.valores?.valoracion) || 0);
  const [encima, setEncima] = useState(0);
  const visible = encima || nota;
  return (
    <form key={clave} action={accion} className="space-y-5" noValidate>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      <input type="hidden" name="porteId" value={porteId} />
      {token ? <input type="hidden" name="t" value={token} /> : null}

      <fieldset aria-describedby="valoracion-ayuda">
        <legend className="mb-2 text-sm font-semibold">Puntuación general del servicio</legend>
        <div className="flex flex-wrap items-center gap-4" onMouseLeave={() => setEncima(0)}>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="cursor-pointer" onMouseEnter={() => setEncima(n)}>
                <input
                  type="radio"
                  name="valoracion"
                  value={n}
                  checked={nota === n}
                  onChange={() => setNota(n)}
                  className="peer sr-only"
                  aria-label={`${n} de 5 · ${TEXTO_NOTA[n]}`}
                />
                <Icono
                  nombre="estrella"
                  className={cx(
                    "size-9 rounded transition peer-focus-visible:ring-2 peer-focus-visible:ring-marca",
                    n <= visible ? "fill-marca text-marca" : "text-gray-300",
                  )}
                />
              </label>
            ))}
          </div>
          {visible ? (
            <span className="font-semibold" aria-live="polite">
              {visible} de 5 · {TEXTO_NOTA[visible]}
            </span>
          ) : null}
        </div>
        <p id="valoracion-ayuda" className="mt-2 text-sm text-gris">
          1 (Muy malo) · 5 (Excelente)
        </p>
        {estado.errores?.valoracion ? <p className="mt-1 text-xs font-medium text-marca">{estado.errores.valoracion}</p> : null}
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor="comentario" className="text-sm font-semibold">
          Comentarios (opcional)
        </label>
        <AreaTexto nombre="comentario" errores={estado.errores} valores={estado.valores} maxLength={2000} placeholder="¿Qué te ha parecido el servicio?" />
      </div>

      <div className="flex gap-3 rounded-tarjeta bg-blue-50 p-4 text-sm">
        <Icono nombre="info" className="mt-0.5 size-5 shrink-0 text-info" />
        <div>
          <p className="font-semibold text-info">Solo puedes valorar cada porte una vez</p>
          <p className="mt-0.5">Cuando la envíes, la valoración queda registrada y ya no se puede modificar.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <BotonEnviar pendiente="Enviando…">
          Enviar valoración
          <Icono nombre="enviar" className="size-4" />
        </BotonEnviar>
        <Link href={volver} className="text-sm font-semibold hover:text-marca">
          Ahora no
        </Link>
      </div>
    </form>
  );
}
