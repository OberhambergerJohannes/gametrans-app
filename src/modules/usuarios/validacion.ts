import { z } from "zod";

export const telefonoSchema = z
  .string()
  .trim()
  .transform((s) => s.replace(/[\s.-]/g, ""))
  .pipe(z.string().regex(/^\+?\d{9,15}$/, "Introduce un teléfono válido, por ejemplo +34 600 000 000"));

const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((s) => (s === "" ? null : s));

export const contrasenaSchema = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .max(72, "La contraseña es demasiado larga");

export const nombreUsuarioSchema = z
  .string()
  .trim()
  .min(3, "El nombre de usuario debe tener al menos 3 caracteres")
  .max(60)
  .regex(/^[a-zA-Z0-9._-]+$/, "Usa solo letras, números, puntos, guiones o guiones bajos");

/** RQI-001 Cliente (C2, C8). */
export const datosClienteSchema = z.object({
  nombre: z.string().trim().min(2, "Indica tu nombre o razón social").max(200),
  telefono: telefonoSchema,
  domicilioOficinas: opcional(300),
  domicilioCargas: opcional(300),
  formaPago: opcional(100),
});

/** C1 */
export const accesoSchema = z.object({
  email: z.email("Introduce un correo electrónico válido").trim(),
  contrasena: z.string().min(1, "Introduce tu contraseña"),
});

/** C2: RQI-007 + RQI-001 + privacy consent (RQNF-011). */
export const registroSchema = datosClienteSchema.extend({
  nombreUsuario: nombreUsuarioSchema,
  email: z.email("Introduce un correo electrónico válido").trim().max(200),
  contrasena: contrasenaSchema,
  aceptaPrivacidad: z.literal(true, "Debes aceptar la política de privacidad"),
});

/** C8 «Mi cuenta»: personal data, company data (RQI-001) and notification preferences. */
export const perfilSchema = datosClienteSchema.extend({
  nombreUsuario: nombreUsuarioSchema,
  personaContacto: opcional(200),
  cif: z
    .string()
    .trim()
    .toUpperCase()
    .transform((s) => s.replace(/[\s-]/g, ""))
    .pipe(z.union([z.literal(""), z.string().regex(/^[A-Z0-9]{8,10}$/, "Introduce un CIF/NIF válido, por ejemplo B41234567")]))
    .transform((s) => s || null),
  avisoCorreo: z.boolean(),
  avisoSms: z.boolean(),
  avisoEncuesta: z.boolean(),
});

export const cambioContrasenaSchema = z.object({
  actual: z.string().min(1, "Introduce tu contraseña actual"),
  nueva: contrasenaSchema,
});

/** C3 step 2 */
export const nuevaContrasenaSchema = z
  .object({ nueva: contrasenaSchema, confirmacion: z.string() })
  .refine((d) => d.nueva === d.confirmacion, { message: "Las contraseñas no coinciden", path: ["confirmacion"] });
