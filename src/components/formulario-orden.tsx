"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { ESTADO_INICIAL, type EstadoFormulario } from "@/lib/formularios";
import { crearOrdenInterna, enviarOrdenTransportista, guardarOrden } from "@/modules/documentos/acciones";
import { BotonEnviar, useClaveFormulario } from "./cliente";
import { Icono } from "./iconos";
import { AreaTexto, Aviso, boton, Campo, cx, Entrada, entrada, selector, Tarjeta, TituloTarjeta } from "./ui";

export type Transportista = { id: number; nombre: string; cif: string; telefono: string | null; email: string };
export type ValoresOrden = {
  ordenId?: number;
  codigo?: string;
  emitida?: string;
  porte?: { id: number; texto: string };
  cliente?: { nombre: string; conCuenta: boolean };
  tipoServicio: "CARGA_COMPLETA" | "GRUPAJE" | "CARGA_PARCIAL";
  transportistaId: string;
  fechaTransporte: string;
  fechaEntrega: string;
  origen: string;
  destino: string;
  mercancia: string;
  observaciones: string;
  chofer: string;
  matriculaTractora: string;
  matriculaRemolque: string;
  precioCliente: string;
  precioTransportista: string;
  datosAdicionales: string;
};

const PLANTILLAS = [
  { valor: "CARGA_COMPLETA", titulo: "Carga completa nacional", texto: "Un cargador y un destinatario." },
  { valor: "GRUPAJE", titulo: "Grupaje", texto: "Varias recogidas o entregas." },
  { valor: "CARGA_PARCIAL", titulo: "Carga parcial", texto: "Parte del camión, con metros de carga." },
] as const;

/**
 * G2 «Orden de carga» — CU-016 / CU-008 (RQI-003). Used to edit an existing
 * order and, with `clientes`, to write down a request received by phone.
 */
export function FormularioOrden({
  inicial,
  transportistas,
  clientes,
}: {
  inicial: ValoresOrden;
  transportistas: Transportista[];
  clientes?: { id: number; nombre: string; email: string; domicilioCargas?: string | null }[];
}) {
  const crear = Boolean(clientes);
  const [estado, accion] = useActionState<EstadoFormulario, FormData>(crear ? crearOrdenInterna : guardarOrden, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  const v = estado.valores;
  const e = estado.errores;
  const val = (k: keyof ValoresOrden) => v?.[k] ?? String(inicial[k] ?? "");
  const [tipo, setTipo] = useState(val("tipoServicio"));
  const [transportistaId, setTransportistaId] = useState(val("transportistaId"));
  const [clienteId, setClienteId] = useState(v?.clienteId ?? "");
  const t = transportistas.find((x) => String(x.id) === transportistaId);
  const [recogida, setRecogida] = useState(val("fechaTransporte"));
  const formulario = useRef<HTMLFormElement>(null);

  /** Picking a known client fills the pick-up place with their loading address, if still empty. */
  function elegirCliente(id: string) {
    setClienteId(id);
    const origen = formulario.current?.elements.namedItem("origen");
    const domicilio = clientes?.find((c) => String(c.id) === id)?.domicilioCargas;
    if (origen instanceof HTMLInputElement && !origen.value && domicilio) origen.value = domicilio;
  }

  return (
    <form ref={formulario} key={clave} action={accion} className="space-y-6" noValidate>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      {estado.ok ? <Aviso tipo="exito">{estado.mensaje}</Aviso> : null}
      {inicial.ordenId ? <input type="hidden" name="ordenId" value={inicial.ordenId} /> : null}

      <Tarjeta>
        <TituloTarjeta icono="documento">Plantilla</TituloTarjeta>
        <div className="grid gap-3 sm:grid-cols-3">
          {PLANTILLAS.map((p) => (
            <label
              key={p.valor}
              className={cx(
                "flex cursor-pointer justify-between gap-2 rounded-tarjeta border-2 p-4",
                tipo === p.valor ? "border-marca bg-marca-suave" : "border-borde hover:border-gray-300",
              )}
            >
              <span>
                <span className="block font-semibold">{p.titulo}</span>
                <span className="mt-1 block text-sm text-tinta-suave">{p.texto}</span>
              </span>
              <input type="radio" name="tipoServicio" value={p.valor} checked={tipo === p.valor} onChange={() => setTipo(p.valor)} className="mt-1 size-4 accent-marca" />
            </label>
          ))}
        </div>
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono="editar">Datos de la orden</TituloTarjeta>
        {crear ? (
          <div className="space-y-4">
            <Campo etiqueta="Cliente" nombre="clienteId" ayuda="Si es un cliente nuevo, deja «Cliente nuevo» y rellena sus datos.">
              <select id="clienteId" name="clienteId" value={clienteId} onChange={(x) => elegirCliente(x.target.value)} className={selector}>
                <option value="">Cliente nuevo</option>
                {clientes!.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} · {c.email}
                  </option>
                ))}
              </select>
            </Campo>
            {clienteId === "" ? (
              <div className="grid gap-4 rounded-tarjeta bg-fondo-alt p-4 sm:grid-cols-2">
                <Campo etiqueta="Nombre o razón social" nombre="cliente.nombre" error={e?.["cliente.nombre"]}>
                  <Entrada nombre="cliente.nombre" errores={e} valores={v} />
                </Campo>
                <Campo etiqueta="Persona de contacto" nombre="cliente.personaContacto" error={e?.["cliente.personaContacto"]}>
                  <Entrada nombre="cliente.personaContacto" errores={e} valores={v} />
                </Campo>
                <Campo etiqueta="Teléfono" nombre="cliente.telefono" error={e?.["cliente.telefono"]}>
                  <Entrada nombre="cliente.telefono" type="tel" errores={e} valores={v} />
                </Campo>
                <Campo etiqueta="Correo electrónico" nombre="cliente.email" error={e?.["cliente.email"]} ayuda="Recibirá el acuse de recibo y los avisos.">
                  <Entrada nombre="cliente.email" type="email" errores={e} valores={v} />
                </Campo>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Número" nombre="numero" ayuda="Se asigna solo.">
              <input id="numero" value={inicial.codigo} readOnly className={cx(entrada, "text-tinta-suave")} />
            </Campo>
            <Campo etiqueta="Fecha de emisión" nombre="emitida">
              <input id="emitida" value={inicial.emitida} readOnly className={cx(entrada, "text-tinta-suave")} />
            </Campo>
            <Campo etiqueta="Porte" nombre="porte">
              <Link id="porte" href={`/gestion/portes/${inicial.porte?.id}`} className={cx(entrada, "flex items-center gap-2 bg-white hover:border-marca")}>
                <Icono nombre="buscar" className="size-4 text-gris" />
                {inicial.porte?.texto}
              </Link>
            </Campo>
            <Campo
              etiqueta="Cliente"
              nombre="cliente"
              ayuda={inicial.cliente?.conCuenta ? "Cuenta registrada: la orden aparecerá en su área de cliente." : "Cliente sin cuenta: recibe los avisos por correo."}
            >
              <input id="cliente" value={inicial.cliente?.nombre} readOnly className={cx(entrada, "text-tinta-suave")} />
            </Campo>
          </div>
        )}
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono="camion">Transportista</TituloTarjeta>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Transportista" nombre="transportistaId" error={e?.transportistaId}>
            <select id="transportistaId" name="transportistaId" value={transportistaId} onChange={(x) => setTransportistaId(x.target.value)} className={selector}>
              <option value="">Sin asignar todavía</option>
              {transportistas.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nombre}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="CIF" nombre="t-cif">
            <input id="t-cif" value={t?.cif ?? ""} readOnly className={cx(entrada, "text-tinta-suave")} />
          </Campo>
          <Campo etiqueta="Teléfono" nombre="t-tel">
            <input id="t-tel" value={t?.telefono ?? ""} readOnly className={cx(entrada, "text-tinta-suave")} />
          </Campo>
          <Campo etiqueta="Correo para la orden" nombre="t-email">
            <input id="t-email" value={t?.email ?? ""} readOnly className={cx(entrada, "text-tinta-suave")} />
          </Campo>
          <Campo etiqueta="Chófer" nombre="chofer" error={e?.chofer}>
            <Entrada nombre="chofer" errores={e} valores={v} inicial={inicial.chofer} />
          </Campo>
          <div className="grid grid-cols-2 gap-4">
            <Campo etiqueta="Matrícula tractora" nombre="matriculaTractora" error={e?.matriculaTractora}>
              <Entrada nombre="matriculaTractora" errores={e} valores={v} inicial={inicial.matriculaTractora} />
            </Campo>
            <Campo etiqueta="Matrícula remolque" nombre="matriculaRemolque" error={e?.matriculaRemolque}>
              <Entrada nombre="matriculaRemolque" errores={e} valores={v} inicial={inicial.matriculaRemolque} />
            </Campo>
          </div>
        </div>
        <p className="mt-3 text-sm text-gris">
          ¿No está en la lista?{" "}
          <Link href="/gestion/transportistas" className="font-semibold text-marca">
            Añadir transportista
          </Link>
        </p>
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono="paquete">Carga</TituloTarjeta>
        <p className="-mt-2 mb-4 text-sm text-gris">Datos copiados del porte. Se pueden corregir si el cliente avisa de algún cambio.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Recogida: lugar" nombre="origen" error={e?.origen}>
            <Entrada nombre="origen" errores={e} valores={v} inicial={inicial.origen} />
          </Campo>
          <Campo etiqueta="Entrega: lugar" nombre="destino" error={e?.destino}>
            <Entrada nombre="destino" errores={e} valores={v} inicial={inicial.destino} />
          </Campo>
          <Campo etiqueta="Recogida: fecha y hora" nombre="fechaTransporte" error={e?.fechaTransporte}>
            <Entrada nombre="fechaTransporte" type="datetime-local" errores={e} valores={v} inicial={inicial.fechaTransporte} onChange={(x) => setRecogida(x.target.value)} />
          </Campo>
          <Campo etiqueta="Entrega prevista" nombre="fechaEntrega" error={e?.fechaEntrega}>
            <Entrada nombre="fechaEntrega" type="datetime-local" errores={e} valores={v} inicial={inicial.fechaEntrega} min={recogida || undefined} />
          </Campo>
          <Campo etiqueta="Mercancía" nombre="mercancia" error={e?.mercancia} className="sm:col-span-2">
            <Entrada nombre="mercancia" errores={e} valores={v} inicial={inicial.mercancia} placeholder="Aceite envasado, 22 palés, unos 18.000 kg" />
          </Campo>
          <Campo etiqueta="Observaciones para el transportista" nombre="observaciones" error={e?.observaciones} className="sm:col-span-2">
            <AreaTexto nombre="observaciones" errores={e} valores={v} inicial={inicial.observaciones} maxLength={1000} />
          </Campo>
        </div>
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono="euro">Importes y datos adicionales</TituloTarjeta>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Precio al cliente (€)" nombre="precioCliente" error={e?.precioCliente} ayuda="Interno: no se imprime en la orden.">
            <Entrada nombre="precioCliente" inputMode="decimal" errores={e} valores={v} inicial={inicial.precioCliente} />
          </Campo>
          <Campo etiqueta="Precio del transportista (€)" nombre="precioTransportista" error={e?.precioTransportista}>
            <Entrada nombre="precioTransportista" inputMode="decimal" errores={e} valores={v} inicial={inicial.precioTransportista} />
          </Campo>
          <Campo
            etiqueta="Datos adicionales"
            nombre="datosAdicionales"
            className="sm:col-span-2"
            ayuda="Campos que exija la normativa, uno por línea: «Campo: valor». Se imprimen en la orden."
          >
            <AreaTexto nombre="datosAdicionales" errores={e} valores={v} inicial={inicial.datosAdicionales} className="font-mono text-xs" />
          </Campo>
        </div>
      </Tarjeta>

      <div className="flex flex-wrap justify-end gap-3">
        <BotonEnviar variante={crear ? "primario" : "secundario"} pendiente="Guardando…">
          {crear ? "Crear porte y orden de carga" : "Guardar"}
        </BotonEnviar>
      </div>
    </form>
  );
}

/** RQF-009 «Enviar al transportista»: PDF attached to an email. */
export function EnviarOrden({ ordenId, enviadaEn, conTransportista }: { ordenId: number; enviadaEn: string | null; conTransportista: boolean }) {
  const [estado, accion] = useActionState(enviarOrdenTransportista, ESTADO_INICIAL);
  const clave = useClaveFormulario(estado);
  return (
    <form key={clave} action={accion} className="flex flex-col items-end gap-2">
      <input type="hidden" name="ordenId" value={ordenId} />
      <div className="flex flex-wrap justify-end gap-3">
        <a href={`/documentos/ordenes/${ordenId}?descargar=1`} className={boton.secundario}>
          <Icono nombre="descarga" className="size-4" />
          Descargar PDF
        </a>
        <BotonEnviar pendiente="Enviando…" disabled={!conTransportista} title={conTransportista ? undefined : "Asigna un transportista y guarda la orden"}>
          {enviadaEn ? "Reenviar al transportista" : "Enviar al transportista"}
          <Icono nombre="enviar" className="size-4" />
        </BotonEnviar>
      </div>
      {estado.error ? <p className="text-sm font-medium text-marca">{estado.error}</p> : null}
      {estado.ok ? <p className="text-sm font-medium text-green-700">{estado.mensaje}</p> : enviadaEn ? <p className="text-sm text-gris">Enviada el {enviadaEn}.</p> : null}
    </form>
  );
}
