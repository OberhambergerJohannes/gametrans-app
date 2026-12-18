import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioOrden } from "@/components/formulario-orden";
import { Cargando, Migas } from "@/components/ui";
import { fechaHoraInput } from "@/lib/formato";
import { listaClientes, listaTransportistas } from "@/modules/portes/consultas";
import { exigirEmpleado } from "@/modules/usuarios/sesion";

export const metadata: Metadata = { title: "Nueva solicitud por teléfono" };

/** G1 «Nueva solicitud» — CU-016: a request received by phone, email or WhatsApp becomes a porte with its load order. */
export default function NuevaOrden() {
  return (
    <>
      <Migas pasos={[{ texto: "Órdenes de carga", href: "/gestion/ordenes" }, { texto: "Nueva" }]} />
      <h1 className="text-3xl font-bold sm:text-4xl">Nueva solicitud por teléfono</h1>
      <p className="mt-2 mb-6 text-tinta-suave">
        Crea el porte (en estado Pendiente) y su orden de carga. El cliente recibe el acuse de recibo por correo, igual que si la hubiera hecho en la web.
      </p>
      <Suspense fallback={<Cargando />}>
        <Formulario />
      </Suspense>
    </>
  );
}

/** Default pick-up time for a phone request: tomorrow at 8:00 (Spanish time). */
function mananaALas8() {
  return `${fechaHoraInput(new Date(Date.now() + 864e5)).slice(0, 10)}T08:00`;
}

async function Formulario() {
  await exigirEmpleado("/gestion/ordenes/nueva");
  const [clientes, transportistas] = await Promise.all([listaClientes(), listaTransportistas()]);
  return (
    <div className="max-w-4xl">
      <FormularioOrden
        clientes={clientes}
        transportistas={transportistas}
        inicial={{
          tipoServicio: "CARGA_COMPLETA",
          transportistaId: "",
          fechaTransporte: mananaALas8(),
          fechaEntrega: "",
          origen: "",
          destino: "",
          mercancia: "",
          observaciones: "",
          chofer: "",
          matriculaTractora: "",
          matriculaRemolque: "",
          precioCliente: "",
          precioTransportista: "",
          datosAdicionales: "",
        }}
      />
    </div>
  );
}
