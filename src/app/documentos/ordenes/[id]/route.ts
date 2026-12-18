import type { NextRequest } from "next/server";
import { respuestaArchivo } from "@/lib/descargas";
import { datosPdfOrden, ordenCompleta } from "@/modules/documentos/consultas";
import { pdfOrdenCarga } from "@/modules/documentos/pdf";
import { usuarioActual } from "@/modules/usuarios/sesion";

/**
 * Load order PDF (RQF-005, RQF-009): staff see every order; a client only the
 * orders of their own account (REGN-009). Generated on request, so it always
 * shows the current data.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/documentos/ordenes/[id]">) {
  const usuario = await usuarioActual();
  if (!usuario) return Response.redirect(new URL(`/acceder?siguiente=${encodeURIComponent(req.nextUrl.pathname)}`, req.url), 303);
  const id = Number((await ctx.params).id);
  const o = Number.isInteger(id) ? await ordenCompleta(id) : null;
  const permitido = o && (usuario.rol === "EMPLEADO" || (usuario.clienteId !== null && o.cliente.id === usuario.clienteId));
  if (!o || !permitido) return new Response("No encontrado", { status: 404 });
  const datos = datosPdfOrden(o);
  const pdf = await pdfOrdenCarga(datos);
  return respuestaArchivo(pdf, `${datos.codigoOrden}.pdf`, "application/pdf", req.nextUrl.searchParams.get("descargar") !== "1");
}
