import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/db";
import { CONTENIDOS_PREDETERMINADOS, type Contenidos } from "./predeterminados";

export const ETIQUETA_CACHE_CONTENIDOS = "contenidos";

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Public contents (CU-013, CU-014), cached so public pages are prerendered and
 * load fast (RQNF-007). Editing them from /gestion/contenidos expires the tag.
 * Without a database (local build without secrets) the defaults are used.
 */
export async function obtenerContenidos(): Promise<Contenidos> {
  "use cache";
  cacheTag(ETIQUETA_CACHE_CONTENIDOS);
  cacheLife("hours");

  if (!process.env.DATABASE_URL) return CONTENIDOS_PREDETERMINADOS;
  try {
    const filas = await db().select().from(schema.contenidos);
    const resultado: Record<string, unknown> = { ...CONTENIDOS_PREDETERMINADOS };
    for (const { clave, valor } of filas) {
      if (!(clave in CONTENIDOS_PREDETERMINADOS)) continue;
      const base = CONTENIDOS_PREDETERMINADOS[clave as keyof Contenidos];
      resultado[clave] = esObjeto(base) && esObjeto(valor) ? { ...base, ...valor } : valor;
    }
    return resultado as Contenidos;
  } catch (err) {
    console.error("No se pudieron leer los contenidos; se usan los predeterminados.", err);
    return CONTENIDOS_PREDETERMINADOS;
  }
}
