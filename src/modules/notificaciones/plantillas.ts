import "server-only";
import { ETIQUETA_ESTADO, ETIQUETA_SERVICIO, type EstadoPorte, type TipoServicio } from "@/modules/portes/codigos";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type Plantilla = { asunto: string; html: string; texto: string };

function marco(titulo: string, parrafos: string[], boton?: { texto: string; url: string }): Plantilla["html"] {
  const cuerpo = parrafos.map((p) => `<p style="margin:0 0 14px;line-height:1.55">${p}</p>`).join("");
  const cta = boton
    ? `<p style="margin:22px 0"><a href="${esc(boton.url)}" style="background:#E4212A;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;display:inline-block">${esc(boton.texto)}</a></p>`
    : "";
  return `<!doctype html><html lang="es"><body style="margin:0;background:#F5F5F3;font-family:Inter,Arial,sans-serif;color:#1C1C1C">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#E4212A;color:#fff;padding:18px 24px;font-weight:700;font-size:18px;letter-spacing:.3px">GRUPO GAMETRANS</td></tr>
<tr><td style="padding:24px"><h1 style="font-size:20px;margin:0 0 16px">${esc(titulo)}</h1>${cuerpo}${cta}</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid #E7E7E5;font-size:12px;color:#6B6B6E">
Grupo Gametrans, S.L. · Av. Averroes nº 8, Edificio Acrópolis, 1ª planta, Mód. 106 · 41020 Sevilla<br>
Teléfono 954 999 138 · WhatsApp 674 270 301 · administration@grupogametrans.com</td></tr>
</table></td></tr></table></body></html>`;
}

const texto = (titulo: string, lineas: string[]) =>
  [titulo, "", ...lineas.map((l) => l.replace(/<[^>]+>/g, "")), "", "Grupo Gametrans · 954 999 138"].join("\n");

type DatosPorte = {
  codigo: string;
  origen: string;
  destino: string;
  tipoServicio: TipoServicio;
  fechaTransporte: Date;
};

const fecha = (d: Date) =>
  d.toLocaleDateString("es-ES", { day: "2-digit", month: "long", year: "numeric", timeZone: "Europe/Madrid" });

const resumen = (p: DatosPorte) =>
  `<strong>${esc(p.codigo)}</strong> · ${esc(p.origen)} → ${esc(p.destino)} · ${ETIQUETA_SERVICIO[p.tipoServicio]} · ${fecha(p.fechaTransporte)}`;

/** CU-023: acuse de recibo al cliente (RQG-022). */
export function recepcionCliente(p: DatosPorte, urlSeguimiento?: string): Plantilla {
  const t = `Hemos recibido tu solicitud ${p.codigo}`;
  const l = [
    `Gracias por confiar en Grupo Gametrans. Tu solicitud ya está registrada con el número <strong>${esc(p.codigo)}</strong> y su estado es <strong>Pendiente</strong>.`,
    resumen(p),
    "El departamento de Tráfico la revisará y te avisaremos por correo de cada cambio de estado.",
  ];
  return {
    asunto: t,
    html: marco(t, l, urlSeguimiento ? { texto: "Ver mis portes", url: urlSeguimiento } : undefined),
    texto: texto(t, l),
  };
}

/** CU-023: aviso a Tráfico (RQG-021, RQNF-008). */
export function avisoTrafico(p: DatosPorte, cliente: string, urlGestion: string): Plantilla {
  const t = `Nueva solicitud ${p.codigo} de ${cliente}`;
  const l = [`Ha entrado una nueva solicitud de porte de <strong>${esc(cliente)}</strong>.`, resumen(p)];
  return { asunto: t, html: marco(t, l, { texto: "Revisar solicitud", url: urlGestion }), texto: texto(t, l) };
}

/** CU-025 / CU-028: cambio de estado o incidencia (RQG-022), con encuesta si COMPLETADO (RQG-024). */
export function cambioEstado(
  p: DatosPorte,
  estado: EstadoPorte,
  comentario: string | null,
  urlEncuesta?: string,
): Plantilla {
  const t =
    estado === "INCIDENTADO"
      ? `Incidencia en tu porte ${p.codigo}`
      : `Tu porte ${p.codigo} está ahora ${ETIQUETA_ESTADO[estado].toLowerCase()}`;
  const l = [resumen(p), `Nuevo estado: <strong>${ETIQUETA_ESTADO[estado]}</strong>.`];
  if (comentario) l.push(`Comentario de Gametrans: «${esc(comentario)}»`);
  if (urlEncuesta) l.push("¿Qué tal ha ido? Nos ayudaría mucho que valoraras el servicio. Solo te llevará un minuto.");
  return {
    asunto: t,
    html: marco(t, l, urlEncuesta ? { texto: "Valorar el servicio", url: urlEncuesta } : undefined),
    texto: texto(t, urlEncuesta ? [...l, urlEncuesta] : l),
  };
}

/** CU-026: cancelación o eliminación (RQG-014). */
export function cancelacion(p: DatosPorte, motivo: string | null): Plantilla {
  const t = `Tu solicitud ${p.codigo} ha sido cancelada`;
  const l = [resumen(p), "Lamentamos informarte de que tu solicitud de porte ha sido cancelada."];
  if (motivo) l.push(`Motivo: «${esc(motivo)}»`);
  l.push("Si tienes cualquier duda, llámanos al 954 999 138 o escríbenos por WhatsApp al 674 270 301.");
  return { asunto: t, html: marco(t, l), texto: texto(t, l) };
}

/** RQF-009: orden de carga en PDF al transportista. */
export function ordenCargaTransportista(codigoOrden: string, p: DatosPorte): Plantilla {
  const t = `Orden de carga ${codigoOrden}`;
  const l = [`Adjuntamos la orden de carga <strong>${esc(codigoOrden)}</strong>.`, resumen(p)];
  return { asunto: t, html: marco(t, l), texto: texto(t, l) };
}
