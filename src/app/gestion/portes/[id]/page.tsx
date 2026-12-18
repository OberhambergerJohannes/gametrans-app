import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AvisoIncidencia, FilaDocumento, Historial } from "@/components/detalle-porte";
import { EliminarPorte, FormularioEstado, FormularioRevision } from "@/components/formularios-portes";
import { Icono } from "@/components/iconos";
import { Aviso, boton, Cargando, cx, InsigniaEstado, ListaDatos, Migas, Tarjeta, TituloTarjeta } from "@/components/ui";
import { enlaceTelefono, fecha, fechaHora } from "@/lib/formato";
import { codigoAlbaran, codigoOrden, codigoPorte, ETIQUETA_SERVICIO, TRANSICIONES } from "@/modules/portes/codigos";
import { detallePorteGestion, fichaCliente } from "@/modules/portes/consultas";
import { exigirEmpleado } from "@/modules/usuarios/sesion";

/** G1 «Revisar solicitud» (PENDIENTE) / «Gestionar porte» (other states) — CU-004, CU-006, CU-007, CU-009, CU-029. */
export default function PorteGestion({ params }: PageProps<"/gestion/portes/[id]">) {
  return (
    <Suspense fallback={<Cargando texto="Cargando el porte…" />}>
      <Contenido params={params} />
    </Suspense>
  );
}

type Detalle = NonNullable<Awaited<ReturnType<typeof detallePorteGestion>>>;

async function Contenido({ params }: { params: PageProps<"/gestion/portes/[id]">["params"] }) {
  const { id } = await params;
  await exigirEmpleado(`/gestion/portes/${id}`);
  const porteId = Number(id);
  const d = Number.isInteger(porteId) ? await detallePorteGestion(porteId) : null;
  if (!d || d.ordenes.length === 0) notFound();
  const codigo = codigoPorte(d.porte.id, d.porte.creadoEn);
  const pendiente = d.porte.estadoActual === "PENDIENTE";

  return (
    <>
      <Migas pasos={[{ texto: "Portes", href: "/gestion/portes" }, { texto: codigo }]} />
      <h1 className="mb-6 flex flex-wrap items-center gap-3 text-3xl font-bold sm:text-4xl">
        {pendiente ? "Solicitud" : "Porte"} {codigo}
        <InsigniaEstado estado={d.porte.estadoActual} />
      </h1>
      {pendiente ? <Revision d={d} /> : <Gestion d={d} codigo={codigo} />}
    </>
  );
}

/** CU-024 «Validar solicitud»: fields Tráfico needs before accepting. */
function camposVacios(d: Detalle) {
  const faltan: string[] = [];
  for (const { orden, cliente } of d.ordenes) {
    if (!orden.mercancia) faltan.push("mercancía");
    if (!cliente.telefono) faltan.push("teléfono del cliente");
    if (!cliente.personaContacto) faltan.push("persona de contacto");
    if (!orden.fechaEntrega) faltan.push("fecha de entrega");
  }
  return [...new Set(faltan)];
}

async function Revision({ d }: { d: Detalle }) {
  const { orden, cliente, cuenta } = d.ordenes[0];
  const ficha = await fichaCliente(cliente.id, d.porte.id);
  const faltan = camposVacios(d);
  const codigo = codigoPorte(d.porte.id, d.porte.creadoEn);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
      <div className="space-y-6">
        {faltan.length === 0 ? (
          <div className="flex gap-3 rounded-tarjeta border border-green-200 bg-green-50 p-4 text-sm">
            <Icono nombre="check" className="mt-0.5 size-5 shrink-0 text-green-700" />
            <div>
              <p className="font-semibold text-green-800">Datos completos</p>
              <p className="mt-0.5">La comprobación automática no ha encontrado campos vacíos en esta solicitud.</p>
            </div>
          </div>
        ) : (
          <Aviso tipo="incidencia" className="flex gap-3">
            <Icono nombre="alerta" className="mt-0.5 size-5 shrink-0" />
            <span>
              <strong>Faltan datos:</strong> {faltan.join(", ")}. Puedes completarlos en la{" "}
              <Link href={`/gestion/ordenes/${orden.id}`} className="font-semibold underline">
                orden de carga
              </Link>{" "}
              o pedírselos al cliente antes de aceptar.
            </span>
          </Aviso>
        )}

        <Tarjeta>
          <TituloTarjeta icono="paquete">Datos de la solicitud</TituloTarjeta>
          <div className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
            <ListaDatos
              filas={[
                ["Cliente", cliente.nombre],
                ["Contacto", cliente.personaContacto],
                ["Teléfono", cliente.telefono ? <a key="t" href={enlaceTelefono(cliente.telefono)} className="hover:text-marca">{cliente.telefono}</a> : null],
                ["Correo", <a key="c" href={`mailto:${cliente.email}`} className="break-all hover:text-marca">{cliente.email}</a>],
                ["Solicitada", fechaHora(d.porte.creadoEn)],
              ]}
            />
            <ListaDatos
              filas={[
                ["Tipo de servicio", ETIQUETA_SERVICIO[orden.tipoServicio]],
                ["Origen", orden.origen],
                ["Destino", orden.destino],
                ["Recogida", fecha(orden.fechaTransporte)],
                ["Entrega", orden.fechaEntrega ? fecha(orden.fechaEntrega) : "Sin indicar"],
              ]}
            />
          </div>
          <ListaDatos className="mt-4 border-t border-borde pt-4" filas={[["Mercancía", orden.mercancia], ...(orden.observaciones ? ([["Observaciones", orden.observaciones]] as [string, string][]) : [])]} />
        </Tarjeta>

        <Tarjeta>
          <TituloTarjeta icono="check">Decisión</TituloTarjeta>
          <FormularioRevision porteId={d.porte.id} />
        </Tarjeta>
      </div>

      <aside className="space-y-6">
        <Tarjeta>
          <TituloTarjeta
            icono="usuario"
            extra={
              <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", cuenta ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-600")}>
                <span className={cx("size-1.5 rounded-full", cuenta ? "bg-green-600" : "bg-gray-400")} />
                {cuenta ? "Registrado" : "Sin cuenta"}
              </span>
            }
          >
            Cliente
          </TituloTarjeta>
          <p className="mb-3 font-semibold">{cliente.nombre}</p>
          <ListaDatos filas={[["Portes anteriores", String(ficha.anteriores)], ["Último porte", ficha.ultimo ? fecha(ficha.ultimo) : "—"]]} />
          <Link href={`/gestion/portes?estado=TODOS&cliente=${cliente.id}`} className="mt-4 flex items-center gap-2 text-sm font-semibold hover:text-marca">
            Ver historial del cliente
            <Icono nombre="flechaDer" className="size-4" />
          </Link>
        </Tarjeta>
        <Tarjeta>
          <TituloTarjeta icono="reloj">Historial</TituloTarjeta>
          <Historial historial={d.historial} estado={d.porte.estadoActual} />
        </Tarjeta>
        <Tarjeta>
          <TituloTarjeta icono="papelera">Eliminar solicitud</TituloTarjeta>
          <p className="mb-4 text-sm text-tinta-suave">Para solicitudes duplicadas o que no son reales. Se avisa al cliente de la cancelación.</p>
          <EliminarPorte porteId={d.porte.id} codigo={codigo} />
        </Tarjeta>
      </aside>
    </div>
  );
}

function Gestion({ d, codigo }: { d: Detalle; codigo: string }) {
  const principal = d.ordenes[0];
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
      <div className="space-y-6">
        <AvisoIncidencia estado={d.porte.estadoActual} tuvoIncidencia={d.porte.tuvoIncidencia} historial={d.historial} />
        <Tarjeta>
          <TituloTarjeta icono="editar">Actualizar estado</TituloTarjeta>
          <FormularioEstado porteId={d.porte.id} actual={d.porte.estadoActual} />
        </Tarjeta>
        <Tarjeta>
          <TituloTarjeta icono="documento">Documentos del porte</TituloTarjeta>
          <div className="space-y-3">
            {d.ordenes.map(({ orden, cliente, transportista }) => {
              const albaran = d.albaranes.find((a) => a.clienteId === cliente.id);
              const co = codigoOrden(orden.id, orden.creadoEn);
              return (
                <div key={orden.id} className="space-y-3">
                  <FilaDocumento
                    titulo={`Orden de carga ${co}${d.ordenes.length > 1 ? ` · ${cliente.nombre}` : ""}`}
                    detalle={`${transportista?.nombre ?? "Sin transportista asignado"} · emitida el ${fecha(orden.creadoEn)}${orden.enviadaTransportistaEn ? " · enviada" : ""}`}
                    accion={
                      <div className="flex items-center gap-3">
                        <Link href={`/gestion/ordenes/${orden.id}`} className="text-sm font-semibold hover:text-marca">
                          Editar
                        </Link>
                        <a href={`/documentos/ordenes/${orden.id}`} target="_blank" rel="noopener" className="flex items-center gap-1.5 text-sm font-semibold hover:text-marca">
                          <Icono nombre="descarga" className="size-4" />
                          PDF
                        </a>
                      </div>
                    }
                  />
                  {albaran ? (
                    <FilaDocumento
                      icono="lista"
                      titulo={`Albarán ${codigoAlbaran(albaran.id, albaran.creadoEn)}`}
                      detalle={`Entrega del ${fecha(albaran.fecha)}${albaran.archivoPath ? " · escaneado" : ""}`}
                      href={`/documentos/albaranes/${albaran.id}`}
                    />
                  ) : (
                    <FilaDocumento
                      icono="lista"
                      titulo="Albarán"
                      detalle="Todavía no se ha registrado"
                      accion={
                        <Link href={`/gestion/albaranes?orden=${orden.id}#registrar`} className={cx(boton.secundario, "py-1.5")}>
                          <Icono nombre="subir" className="size-4" />
                          Registrar albarán
                        </Link>
                      }
                    />
                  )}
                </div>
              );
            })}
          </div>
        </Tarjeta>
        {TRANSICIONES[d.porte.estadoActual].includes("CANCELADO") ? (
          <Tarjeta>
            <TituloTarjeta icono="papelera">Eliminar porte</TituloTarjeta>
            <p className="mb-4 text-sm text-tinta-suave">Cancela el porte y avisa a todos sus clientes. El historial se conserva.</p>
            <EliminarPorte porteId={d.porte.id} codigo={codigo} />
          </Tarjeta>
        ) : null}
      </div>

      <aside className="space-y-6">
        <Tarjeta>
          <TituloTarjeta icono="paquete" extra={<InsigniaEstado estado={d.porte.estadoActual} />}>
            Resumen del porte
          </TituloTarjeta>
          <p className="mb-4 font-display text-2xl font-semibold">{codigo}</p>
          <ListaDatos
            filas={[
              ["Tipo", ETIQUETA_SERVICIO[principal.orden.tipoServicio]],
              ["Origen", principal.orden.origen],
              ["Destino", principal.orden.destino],
              ["Chófer", principal.orden.chofer],
              ["Recogida", fechaHora(principal.orden.fechaTransporte)],
              ["Entrega prevista", principal.orden.fechaEntrega ? fechaHora(principal.orden.fechaEntrega) : null],
            ]}
          />
        </Tarjeta>
        <Tarjeta>
          <TituloTarjeta icono="usuario">{d.ordenes.length > 1 ? "Clientes" : "Cliente"}</TituloTarjeta>
          <div className="space-y-4 text-sm">
            {d.ordenes.map(({ orden, cliente, cuenta }) => (
              <div key={orden.id}>
                <p className="font-semibold">
                  {cliente.nombre} {cuenta ? <span className="text-xs font-normal text-green-700">· con cuenta</span> : null}
                </p>
                {cliente.personaContacto ? <p>{cliente.personaContacto}</p> : null}
                <p>
                  <a href={enlaceTelefono(cliente.telefono)} className="hover:text-marca">
                    {cliente.telefono}
                  </a>{" "}
                  ·{" "}
                  <a href={`mailto:${cliente.email}`} className="break-all hover:text-marca">
                    {cliente.email}
                  </a>
                </p>
              </div>
            ))}
          </div>
        </Tarjeta>
        <Tarjeta>
          <TituloTarjeta icono="reloj">Historial</TituloTarjeta>
          <Historial historial={d.historial} estado={d.porte.estadoActual} />
        </Tarjeta>
      </aside>
    </div>
  );
}
