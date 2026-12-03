import { z } from "zod";

/** Spanish/intl phone: optional +prefix, 9–15 digits once spaces are removed. */
const telefono = z
  .string()
  .trim()
  .transform((s) => s.replace(/[\s.-]/g, ""))
  .pipe(z.string().regex(/^\+?\d{9,15}$/, "Introduce un teléfono válido, por ejemplo +34 600 000 000"));

/** CU-024 Validar solicitud — W4/W4b (sin cuenta) y C7 (con cuenta). Shared by the form and the server. */
export const solicitudPorteSchema = z.object({
  contacto: z.object({
    personaContacto: z.string().trim().min(2, "Indica tu nombre y apellidos").max(200),
    empresa: z.string().trim().min(2, "Indica la empresa o razón social").max(200),
    email: z.email("Introduce un correo electrónico válido").trim().max(200),
    telefono,
  }),
  tipoServicio: z.enum(["CARGA_COMPLETA", "GRUPAJE", "CARGA_PARCIAL"], "Elige un tipo de servicio"),
  origen: z.string().trim().min(3, "Indica el lugar de carga").max(300),
  destino: z.string().trim().min(3, "Indica el lugar de descarga").max(300),
  fechaTransporte: z.coerce
    .date("Indica una fecha válida")
    .refine((d) => d.getTime() >= Date.now() - 24 * 3600 * 1000, "La fecha no puede estar en el pasado"),
  mercancia: z.string().trim().min(3, "Describe brevemente la mercancía").max(1000),
  aceptaPrivacidad: z.literal(true, "Debes aceptar la política de privacidad"),
});

export type SolicitudPorte = z.infer<typeof solicitudPorteSchema>;
