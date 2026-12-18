import { fecha } from "@/lib/formato";
import { codigoPorte, ETIQUETA_SERVICIO } from "@/modules/portes/codigos";
import type { porteParaValorar } from "@/modules/encuestas/consultas";
import { InsigniaEstado, ListaDatos, Tarjeta, TituloTarjeta } from "./ui";

export type PorteValorar = NonNullable<Awaited<ReturnType<typeof porteParaValorar>>>;

/** E1 «Resumen del porte» side card. */
export function ResumenValorar({ p }: { p: PorteValorar }) {
  return (
    <Tarjeta>
      <TituloTarjeta icono="paquete">Resumen del porte</TituloTarjeta>
      <p className="mb-4 font-display text-2xl font-semibold">{codigoPorte(p.porteId, p.creadoEn)}</p>
      <ListaDatos
        filas={[
          ["Tipo de servicio", ETIQUETA_SERVICIO[p.tipoServicio]],
          ["Origen", p.origen],
          ["Destino", p.destino],
          ["Recogida", fecha(p.fechaTransporte)],
          ["Entrega", fecha(p.fechaEntrega)],
          ["Estado", <InsigniaEstado key="e" estado={p.estado} />],
        ]}
      />
    </Tarjeta>
  );
}
