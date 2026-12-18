import { and, or, sql, type SQL, type SQLWrapper } from "drizzle-orm";

/**
 * Free-text search shared by the lists (portes, órdenes de carga, albaranes).
 *
 * - Every word must appear in at least one field, in any order: «Sevilla Madrid»
 *   finds a porte from Sevilla to Madrid although origin and destination are
 *   different columns.
 * - Accents and case are ignored on both sides: «malaga» finds «Málaga».
 * - Route separators and linking words are skipped: «Sevilla → Madrid»,
 *   «Sevilla-Madrid» and «Sevilla a Madrid» search for «sevilla» and «madrid».
 * - Codes such as «PT-2026-0005» stay whole, so callers can match them by id.
 */

const CON_ACENTO = "áàâäãéèêëíìîïóòôöõúùûüñç";
const SIN_ACENTO = "aaaaaeeeeiiiiooooouuuunc";
const ENLACES = new Set(["a", "al", "hasta", "de", "del", "y", "e", "para"]);
const CODIGO = /^[a-z]{2}-\d{4}-\d+$/i;

export type Palabra = {
  /** The word as typed (for code/id detection). */
  texto: string;
  /** LIKE pattern on the accent-free, lower-case text: `%word%`. */
  patron: string;
};

/** Lower case without accents, the same transformation `sinAcentos` applies in SQL. */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function palabrasDe(q: string): Palabra[] {
  const trozos = q
    .split(/[\s,;/|→⇒>]+|->|=>|[–—]/)
    .flatMap((t) => (CODIGO.test(t) ? [t] : t.split("-")))
    .map((t) => t.replace(/^[^\p{L}\p{N}#]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter((t) => t && /[\p{L}\p{N}]/u.test(t));
  const utiles = trozos.filter((t) => !ENLACES.has(normalizar(t)));
  const elegidas = (utiles.length ? utiles : trozos).slice(0, 8);
  return elegidas.map((texto) => ({
    texto,
    patron: `%${normalizar(texto.replace(/^#/, "")).replace(/[%_\\]/g, "\\$&")}%`,
  }));
}

/** `field` in lower case without accents, comparable with a `Palabra.patron`. */
export function sinAcentos(campo: SQLWrapper): SQL {
  return sql`translate(lower(coalesce(${campo}, '')::text), ${CON_ACENTO}, ${SIN_ACENTO})`;
}

export function contiene(campo: SQLWrapper, palabra: Palabra): SQL {
  return sql`${sinAcentos(campo)} LIKE ${palabra.patron}`;
}

/**
 * Condition for a search box: every word must match at least one of the
 * conditions `alternativas` returns for it. `undefined` for an empty search.
 */
export function buscarPalabras(q: string | undefined, alternativas: (p: Palabra) => SQL[]): SQL | undefined {
  const palabras = q ? palabrasDe(q) : [];
  if (!palabras.length) return undefined;
  return and(...palabras.map((p) => or(...alternativas(p))));
}
