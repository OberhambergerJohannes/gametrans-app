import "server-only";
import { env } from "@/lib/env";

export type Correo = {
  para: string;
  asunto: string;
  html: string;
  texto: string;
  adjuntos?: { nombre: string; contenidoBase64: string }[];
};

/** Sends one transactional email through Brevo's HTTP API. Throws on any non-2xx. */
export async function enviarCorreo(correo: Correo): Promise<{ messageId?: string }> {
  const e = env();
  const destinatario = e.EMAIL_OVERRIDE_TO ?? correo.para;
  const asunto = e.EMAIL_OVERRIDE_TO ? `[PRUEBA → ${correo.para}] ${correo.asunto}` : correo.asunto;

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": e.BREVO_API_KEY,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: e.EMAIL_FROM_NAME, email: e.EMAIL_FROM },
      to: [{ email: destinatario }],
      subject: asunto,
      htmlContent: correo.html,
      textContent: correo.texto,
      ...(correo.adjuntos?.length
        ? { attachment: correo.adjuntos.map((a) => ({ name: a.nombre, content: a.contenidoBase64 })) }
        : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const detalle = (await res.text()).slice(0, 500);
    throw new Error(`Brevo ${res.status}: ${detalle}`);
  }
  return (await res.json().catch(() => ({}))) as { messageId?: string };
}
