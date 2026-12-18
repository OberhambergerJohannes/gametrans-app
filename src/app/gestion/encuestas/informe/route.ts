import type { NextRequest } from "next/server";
import { respuestaArchivo } from "@/lib/descargas";
import { fecha } from "@/lib/formato";
import { pdfInforme } from "@/modules/documentos/pdf";
import { estadisticasEncuestas, leerFiltrosEncuestas } from "@/modules/encuestas/consultas";
import { codigoPorte, ETIQUETA_SERVICIO } from "@/modules/portes/codigos";
import { listaClientes } from "@/modules/portes/consultas";
import { usuarioActual } from "@/modules/usuarios/sesion";

/** G4 «Descargar informe» — CU-021 / RQG-026: the satisfaction report for management, as PDF. */
export async function GET(req: NextRequest) {
  const usuario = await usuarioActual();
  if (usuario?.rol !== "EMPLEADO") return new Response("No autorizado", { status: 403 });

  const f = leerFiltrosEncuestas(Object.fromEntries(req.nextUrl.searchParams));
  const e = await estadisticasEncuestas(f);
  const cliente = f.clienteId ? (await listaClientes()).find((c) => c.id === f.clienteId)?.nombre : undefined;
  const filtros = [
    f.desde || f.hasta ? `Periodo: ${f.desde ? fecha(f.desde) : "inicio"} – ${f.hasta ? fecha(f.hasta) : "hoy"}` : "Todo el periodo",
    cliente ? `Cliente: ${cliente}` : null,
    f.tipoServicio ? `Servicio: ${ETIQUETA_SERVICIO[f.tipoServicio]}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const pdf = await pdfInforme({
    filtros,
    media: e.media,
    total: e.total,
    tasaRespuesta: e.tasaRespuesta,
    porServicio: e.porServicio.map((s) => ({ servicio: ETIQUETA_SERVICIO[s.tipo], media: s.media, total: s.total })),
    comentarios: e.comentarios.map((c) => ({
      fecha: c.fecha,
      cliente: c.cliente,
      servicio: ETIQUETA_SERVICIO[c.tipoServicio],
      valoracion: c.valoracion,
      comentario: c.anotadaPorPersonal ? `${c.comentario ?? ""} (anotada por el personal)`.trim() : c.comentario,
      porte: codigoPorte(c.porteId, c.porteCreadoEn),
    })),
  });
  return respuestaArchivo(pdf, `informe-satisfaccion-${new Date().toISOString().slice(0, 10)}.pdf`, "application/pdf");
}
