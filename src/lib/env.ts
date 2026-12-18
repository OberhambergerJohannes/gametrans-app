import "server-only";
import { z } from "zod";

/**
 * Server configuration, validated on first use (not at import time) so that
 * `next build` and lint/typecheck work without secrets.
 */
const schema = z.object({
  DATABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  SUPABASE_SECRET_KEY: z.string().min(20),
  BREVO_API_KEY: z.string().min(10),
  /** Local tests only: a stand-in for Brevo's API. */
  BREVO_API_URL: z.url().default("https://api.brevo.com/v3"),
  EMAIL_FROM: z.email(),
  EMAIL_FROM_NAME: z.string().default("Grupo Gametrans"),
  /** Bandeja de Tráfico para avisos de nuevas solicitudes (RQG-021). */
  TRAFICO_EMAIL: z.email(),
  /** Preview only: send every email here instead of to real recipients. */
  EMAIL_OVERRIDE_TO: z.email().optional(),
  CRON_SECRET: z.string().min(32),
  /** Signs survey links for clients without an account (E1a). */
  ENCUESTA_SECRET: z.string().min(32),
  APP_URL: z.url().optional(),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Configuración incompleta o inválida: ${missing}`);
    }
    cached = parsed.data;
  }
  return cached;
}

/** Public base URL of this deployment (production domain, preview URL or localhost). */
export function appUrl(): string {
  const e = env();
  if (e.APP_URL) return e.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}
