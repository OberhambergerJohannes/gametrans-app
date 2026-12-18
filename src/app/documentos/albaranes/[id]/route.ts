import type { NextRequest } from "next/server";
import { respuestaArchivo } from "@/lib/descargas";
import { supabaseAdmin } from "@/lib/supabase/server";
import { albaranCompleto, datosPdfAlbaran } from "@/modules/documentos/consultas";
import { pdfAlbaran } from "@/modules/documentos/pdf";
import { usuarioActual } from "@/modules/usuarios/sesion";

/**
 * Delivery note (RQF-005, CU-018): the scanned copy if staff uploaded one,
 * otherwise a PDF generated from the registered data. Clients only see their own.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/documentos/albaranes/[id]">) {
  const usuario = await usuarioActual();
  if (!usuario) return Response.redirect(new URL(`/acceder?siguiente=${encodeURIComponent(req.nextUrl.pathname)}`, req.url), 303);
  const id = Number((await ctx.params).id);
  const a = Number.isInteger(id) ? await albaranCompleto(id) : null;
  const permitido = a && (usuario.rol === "EMPLEADO" || (usuario.clienteId !== null && a.cliente.id === usuario.clienteId));
  if (!a || !permitido) return new Response("No encontrado", { status: 404 });

  const datos = datosPdfAlbaran(a);
  const ruta = a.albaran.archivoPath;
  if (ruta) {
    const { data, error } = await supabaseAdmin().storage.from("documentos").download(ruta);
    if (!error && data) {
      const ext = ruta.split(".").pop() ?? "pdf";
      return respuestaArchivo(await data.arrayBuffer(), `${datos.codigoAlbaran}.${ext}`, data.type || "application/octet-stream");
    }
    console.error("albarán escaneado no disponible", ruta, error);
  }
  return respuestaArchivo(await pdfAlbaran(datos), `${datos.codigoAlbaran}.pdf`, "application/pdf");
}
