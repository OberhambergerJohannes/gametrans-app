/** Presentation helpers. Every date is shown in Spain's time zone (RQNF-013). */

const ZONA = "Europe/Madrid";

export function fecha(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: ZONA });
}

export function fechaHora(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: ZONA,
  });
}

/** "13/11" — short day/month used in tables. */
export function diaMes(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", timeZone: ZONA });
}

/** "13/11 7:40" */
export function diaMesHora(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const x = new Date(d);
  return `${diaMes(x)} ${x.toLocaleTimeString("es-ES", { hour: "numeric", minute: "2-digit", timeZone: ZONA })}`;
}

/** "7:40" */
export function hora(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleTimeString("es-ES", { hour: "numeric", minute: "2-digit", timeZone: ZONA });
}

/** yyyy-mm-dd in Spain's time zone, for `<input type="date">`. */
export function fechaInput(d: Date | string | null | undefined): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString("sv-SE", { timeZone: ZONA });
}

export function euros(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === "") return "—";
  return Number(v).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
}

/** "954 999 138" → "tel:+34954999138" (RQF-010). */
export function enlaceTelefono(telefono: string): string {
  const digitos = telefono.replace(/[^\d+]/g, "");
  return `tel:${digitos.startsWith("+") ? digitos : `+34${digitos}`}`;
}

/** "674 270 301" → "https://wa.me/34674270301" (RQF-010). */
export function enlaceWhatsapp(telefono: string, texto?: string): string {
  const digitos = telefono.replace(/\D/g, "");
  const numero = digitos.length === 9 ? `34${digitos}` : digitos;
  return `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

/** yyyy-mm-ddThh:mm in Spain's time zone, for `<input type="datetime-local">`. */
export function fechaHoraInput(d: Date | string | null | undefined): string {
  if (!d) return "";
  return new Date(d).toLocaleString("sv-SE", { timeZone: ZONA, hour12: false }).replace(" ", "T").slice(0, 16);
}

/** Milliseconds Madrid is ahead of UTC at a given instant (1 h in winter, 2 h in summer). */
function desfaseMadrid(d: Date): number {
  const local = d.toLocaleString("sv-SE", { timeZone: ZONA, hour12: false }).replace(" ", "T");
  return Date.parse(`${local}Z`) - d.getTime();
}

/**
 * "2026-11-12" or "2026-11-12T08:00" typed by someone in Spain → the right UTC
 * instant (the servers run in UTC). Returns null if it is not a valid date.
 */
export function fechaDeMadrid(valor: string): Date | null {
  const m = valor.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/);
  if (!m) return null;
  const [a, mes, dia, h, min] = [+m[1], +m[2], +m[3], +(m[4] ?? 0), +(m[5] ?? 0)];
  const utc = Date.UTC(a, mes - 1, dia, h, min);
  const comprobacion = new Date(utc);
  if (comprobacion.getUTCMonth() !== mes - 1 || comprobacion.getUTCDate() !== dia) return null;
  const primera = utc - desfaseMadrid(new Date(utc));
  return new Date(utc - desfaseMadrid(new Date(primera)));
}
