import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { appUrl, env } from "@/lib/env";

/** HMAC signature for a purpose and some ids, so links cannot be forged by changing numbers. */
const firma = (proposito: string, ...ids: number[]) =>
  createHmac("sha256", env().ENCUESTA_SECRET).update(`${proposito}:${ids.join(":")}`).digest("base64url").slice(0, 32);

const iguales = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * E1a: survey links for clients without an account. The link carries the porte
 * and the client, signed with ENCUESTA_SECRET, so nobody can rate someone
 * else's porte (REST-003).
 */
export function tokenEncuesta(porteId: number, clienteId: number): string {
  return `${porteId}.${clienteId}.${firma("encuesta", porteId, clienteId)}`;
}

export function urlEncuesta(porteId: number, clienteId: number): string {
  return `${appUrl()}/valorar?t=${tokenEncuesta(porteId, clienteId)}`;
}

export function verificarTokenEncuesta(token: string | null | undefined): { porteId: number; clienteId: number } | null {
  const m = token?.match(/^(\d{1,9})\.(\d{1,9})\.([A-Za-z0-9_-]{32})$/);
  if (!m) return null;
  const porteId = Number(m[1]);
  const clienteId = Number(m[2]);
  return iguales(firma("encuesta", porteId, clienteId), m[3]) ? { porteId, clienteId } : null;
}

/**
 * W5 «Crear cuenta para seguir mis portes»: proves that whoever registers just
 * sent requests as this account-less client, so those portes can be moved to
 * the new account. Typing someone else's email is not enough.
 */
export function tokenVinculo(clienteId: number): string {
  return `${clienteId}.${firma("vinculo", clienteId)}`;
}

export function verificarTokenVinculo(token: string | null | undefined): number | null {
  const m = token?.match(/^(\d{1,9})\.([A-Za-z0-9_-]{32})$/);
  if (!m) return null;
  const clienteId = Number(m[1]);
  return iguales(firma("vinculo", clienteId), m[2]) ? clienteId : null;
}
