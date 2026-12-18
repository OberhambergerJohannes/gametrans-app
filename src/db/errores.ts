/** Postgres error code of a failed query (drizzle wraps the driver error in `cause`). */
export function codigoPg(err: unknown): string | undefined {
  let e: unknown = err;
  for (let i = 0; i < 4 && e && typeof e === "object"; i++) {
    const code = (e as { code?: unknown }).code;
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
    e = (e as { cause?: unknown }).cause;
  }
  return undefined;
}

/** Message of a RAISE EXCEPTION in a trigger (code P0001), if that is what failed. */
export function mensajePg(err: unknown): string | undefined {
  let e: unknown = err;
  for (let i = 0; i < 4 && e && typeof e === "object"; i++) {
    if ((e as { code?: unknown }).code === "P0001") return String((e as { message?: unknown }).message ?? "");
    e = (e as { cause?: unknown }).cause;
  }
  return undefined;
}

export const esDuplicado = (err: unknown) => codigoPg(err) === "23505";
