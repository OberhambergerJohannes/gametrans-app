"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { erroresDe, texto, valoresDe, type EstadoFormulario } from "@/lib/formularios";
import { exigirEmpleado } from "@/modules/usuarios/sesion";
import { ETIQUETA_CACHE_CONTENIDOS, obtenerContenidos } from "./contenidos";
import type { ClaveContenido, Contenidos } from "./predeterminados";

const corto = (campo: string, max = 200) => z.string().trim().min(1, `Indica ${campo}`).max(max, `Máximo ${max} caracteres`);
const largo = (campo: string) => z.string().trim().min(1, `Indica ${campo}`).max(20000);
const lineas = (s: string) =>
  s
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
const coordenada = (min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((s) => (s === "" ? null : Number(s.replace(",", "."))))
    .refine((n) => n === null || (Number.isFinite(n) && n >= min && n <= max), "Coordenada no válida");

/** Builds the new value of one content key from its form (CU-015). */
async function leer(clave: ClaveContenido, f: FormData, actual: Contenidos) {
  switch (clave) {
    case "contacto":
      return z
        .object({
          direccion: corto("la dirección", 300),
          telefonos: z
            .string()
            .transform((s) => s.split(/[,/]/).map((t) => t.trim()).filter(Boolean))
            .pipe(z.array(z.string().max(30)).min(1, "Indica al menos un teléfono")),
          whatsapp: corto("el WhatsApp", 30),
          email: z.email("Introduce un correo electrónico válido").trim(),
          indicaciones: z.string().trim().max(500),
          mapa: z.object({ consulta: z.string().trim().max(300), lat: coordenada(-90, 90), lon: coordenada(-180, 180) }),
        })
        .safeParse({
          direccion: texto(f, "direccion"),
          telefonos: texto(f, "telefonos"),
          whatsapp: texto(f, "whatsapp"),
          email: texto(f, "email"),
          indicaciones: texto(f, "indicaciones"),
          mapa: { consulta: texto(f, "mapa.consulta"), lat: texto(f, "mapa.lat"), lon: texto(f, "mapa.lon") },
        });
    case "inicio":
      return z
        .object({
          etiqueta: corto("la etiqueta"),
          titular: corto("el titular"),
          subtitulo: corto("el subtítulo", 400),
          ventajas: z.array(z.string().max(120)).max(6),
          pasos: z.array(z.object({ titulo: corto("el título del paso", 100), texto: corto("el texto del paso", 400) })),
        })
        .safeParse({
          etiqueta: texto(f, "etiqueta"),
          titular: texto(f, "titular"),
          subtitulo: texto(f, "subtitulo"),
          ventajas: lineas(texto(f, "ventajas")),
          pasos: actual.inicio.pasos.map((_, i) => ({ titulo: texto(f, `pasos.${i}.titulo`), texto: texto(f, `pasos.${i}.texto`) })),
        });
    case "servicios":
      return z
        .array(z.object({ tipo: z.enum(["CARGA_COMPLETA", "GRUPAJE", "CARGA_PARCIAL"]), titulo: corto("el nombre", 80), texto: corto("la descripción", 500) }))
        .safeParse(actual.servicios.map((s, i) => ({ tipo: s.tipo, titulo: texto(f, `${i}.titulo`), texto: texto(f, `${i}.texto`) })));
    case "quienes_somos":
      return z
        .object({
          subtitulo: corto("el subtítulo"),
          parrafos: z.array(z.string().max(2000)).min(1, "Escribe al menos un párrafo"),
          valores: z.array(z.object({ titulo: corto("el valor", 60), texto: corto("su descripción", 300) })),
          departamentos: z.array(z.object({ nombre: z.string().min(1).max(60), texto: z.string().max(300) })),
        })
        .safeParse({
          subtitulo: texto(f, "subtitulo"),
          parrafos: texto(f, "parrafos")
            .split(/\n\s*\n/)
            .map((p) => p.trim())
            .filter(Boolean),
          valores: actual.quienes_somos.valores.map((_, i) => ({ titulo: texto(f, `valores.${i}.titulo`), texto: texto(f, `valores.${i}.texto`) })),
          departamentos: lineas(texto(f, "departamentos")).map((l) => {
            const i = l.indexOf(":");
            return i > 0 ? { nombre: l.slice(0, i).trim(), texto: l.slice(i + 1).trim() } : { nombre: l, texto: "" };
          }),
        });
    case "legal":
      return z
        .object({ aviso: largo("el aviso legal"), privacidad: largo("la política de privacidad"), cookies: largo("la política de cookies") })
        .safeParse({ aviso: texto(f, "aviso"), privacidad: texto(f, "privacidad"), cookies: texto(f, "cookies") });
    case "empresa":
      return z
        .object({
          nombre: corto("el nombre"),
          razonSocial: corto("la razón social"),
          lema: corto("el lema"),
          aniosExperiencia: z.coerce.number().int().min(0).max(200),
        })
        .safeParse({
          nombre: texto(f, "nombre"),
          razonSocial: texto(f, "razonSocial"),
          lema: texto(f, "lema"),
          aniosExperiencia: texto(f, "aniosExperiencia"),
        });
  }
}

const CLAVES: ClaveContenido[] = ["empresa", "contacto", "inicio", "servicios", "quienes_somos", "legal"];

/** G — CU-015 / RQNF-022: staff update the public website; the change is live immediately. */
export async function guardarContenido(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const empleado = await exigirEmpleado("/gestion/contenidos");
  const clave = texto(formData, "clave") as ClaveContenido;
  if (!CLAVES.includes(clave)) return { error: "Sección desconocida." };
  const valores = valoresDe(formData);

  const resultado = await leer(clave, formData, await obtenerContenidos());
  if (!resultado.success) return { error: "No se ha publicado nada. Revisa los campos marcados.", errores: erroresDe(resultado.error), valores };

  await db()
    .insert(schema.contenidos)
    .values({ clave, valor: resultado.data, actualizadoPor: empleado.id })
    .onConflictDoUpdate({
      target: schema.contenidos.clave,
      set: { valor: resultado.data, actualizadoPor: empleado.id, actualizadoEn: new Date() },
    });
  updateTag(ETIQUETA_CACHE_CONTENIDOS);
  return { ok: true, mensaje: "Cambios publicados en la web." };
}
