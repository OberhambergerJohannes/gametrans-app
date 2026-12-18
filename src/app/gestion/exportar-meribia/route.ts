import type { NextRequest } from "next/server";
import { db, schema } from "@/db";
import { respuestaArchivo } from "@/lib/descargas";
import { supabaseAdmin } from "@/lib/supabase/server";
import { csvMeribia } from "@/modules/meribia/exportar";
import { idsPortesFiltrados, leerFiltros } from "@/modules/portes/consultas";
import { usuarioActual } from "@/modules/usuarios/sesion";

/**
 * G1 «Exportar a Meribia» — CU-005: every porte of the current filter (not just
 * the visible page). A copy is kept in the file store and logged, so the
 * administration team can see what was sent to the ERP and when.
 */
export async function GET(req: NextRequest) {
  const usuario = await usuarioActual();
  if (usuario?.rol !== "EMPLEADO") return new Response("No autorizado", { status: 403 });

  const params = Object.fromEntries(req.nextUrl.searchParams);
  const filtros = leerFiltros({ ...params, estado: params.estado === "TODOS" ? undefined : params.estado });
  const ids = await idsPortesFiltrados(filtros);
  const { csv, filas } = await csvMeribia(ids);

  const marca = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const nombre = `meribia-portes-${marca}.csv`;
  const ruta = `meribia/${nombre}`;
  const { error } = await supabaseAdmin()
    .storage.from("documentos")
    .upload(ruta, new Blob([csv], { type: "text/csv" }), { contentType: "text/csv; charset=utf-8" });
  if (error) console.error("exportar-meribia: storage", error);
  await db()
    .insert(schema.exportacionesMeribia)
    .values({ creadoPor: usuario.id, filtro: { ...filtros, filas }, numPortes: ids.length, archivoPath: error ? "(no guardado)" : ruta });

  return respuestaArchivo(csv, nombre, "text/csv; charset=utf-8", false);
}
