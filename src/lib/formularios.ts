import type { z } from "zod";

/** State returned by every Server Action behind a form (useActionState). */
export type EstadoFormulario = {
  ok?: boolean;
  /** Message shown at the top of the form (W4b). */
  error?: string;
  mensaje?: string;
  /** Field name → first error message. Nested fields use dots: `contacto.email`. */
  errores?: Record<string, string>;
  /** What the user typed, to refill the form after a failed submit. */
  valores?: Record<string, string>;
};

export const ESTADO_INICIAL: EstadoFormulario = {};

export function erroresDe(error: z.ZodError): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const issue of error.issues) {
    const ruta = issue.path.join(".");
    if (!(ruta in errores)) errores[ruta] = issue.message;
  }
  return errores;
}

/** Text values of a FormData (files and passwords left out), to send back on error. */
export function valoresDe(formData: FormData, excluir: string[] = []): Record<string, string> {
  const valores: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    if (typeof v === "string" && !k.startsWith("$") && !excluir.includes(k) && !/contrasena|password/i.test(k)) {
      valores[k] = v;
    }
  }
  return valores;
}

export const texto = (formData: FormData, campo: string) => {
  const v = formData.get(campo);
  return typeof v === "string" ? v : "";
};

/** Only same-site relative paths (avoids open redirects). */
export function rutaSegura(destino: string | null | undefined, porDefecto: string): string {
  if (!destino || !destino.startsWith("/") || destino.startsWith("//") || destino.startsWith("/\\")) return porDefecto;
  return destino;
}
