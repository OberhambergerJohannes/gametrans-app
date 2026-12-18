/** Visible identifiers used in the mockups: GT-2026-0418 (porte), OC-2026-0311 (orden de carga). */

const formato = (prefijo: string) => (id: number, fecha: Date) =>
  `${prefijo}-${fecha.getUTCFullYear()}-${String(id).padStart(4, "0")}`;

export const codigoPorte = formato("GT");
export const codigoOrden = formato("OC");
export const codigoAlbaran = formato("AL");

/** Accepts "GT-2026-0418", "0418" or "418" and returns the numeric id. */
export function idDesdeCodigo(codigo: string): number | null {
  const m = codigo.trim().match(/^(?:[A-Z]{2}-\d{4}-)?0*(\d+)$/i);
  return m ? Number(m[1]) : null;
}

export const ETIQUETA_ESTADO = {
  PENDIENTE: "Pendiente",
  EN_PROGRESO: "En progreso",
  INCIDENTADO: "Incidentado",
  COMPLETADO: "Completado",
  CANCELADO: "Cancelado",
} as const;

export const ETIQUETA_SERVICIO = {
  CARGA_COMPLETA: "Carga completa",
  GRUPAJE: "Grupaje",
  CARGA_PARCIAL: "Carga parcial",
} as const;

export type EstadoPorte = keyof typeof ETIQUETA_ESTADO;
export type TipoServicio = keyof typeof ETIQUETA_SERVICIO;

/** Allowed transitions (DAS, state diagram of Porte). */
export const TRANSICIONES: Record<EstadoPorte, EstadoPorte[]> = {
  PENDIENTE: ["EN_PROGRESO", "CANCELADO"],
  EN_PROGRESO: ["INCIDENTADO", "COMPLETADO", "CANCELADO"],
  INCIDENTADO: ["EN_PROGRESO"],
  COMPLETADO: [],
  CANCELADO: [],
};
