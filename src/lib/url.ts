type Params = Record<string, string | string[] | undefined>;

/** Rebuilds a query string from the current params with some keys changed (undefined removes it). */
export function conParams(ruta: string, actuales: Params, cambios: Record<string, string | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(actuales)) {
    const valor = Array.isArray(v) ? v[0] : v;
    if (valor && !(k in cambios) && k !== "pagina") q.set(k, valor);
  }
  for (const [k, v] of Object.entries(cambios)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `${ruta}?${s}` : ruta;
}

export const primero = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
