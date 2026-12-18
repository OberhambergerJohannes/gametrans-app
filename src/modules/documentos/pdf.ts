import "server-only";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { euros, fecha, fechaHora } from "@/lib/formato";

/**
 * PDF documents from predefined templates (RQG-017, RQF-009): load order,
 * delivery note (albarán) and the satisfaction report (CU-021). Built with
 * pdf-lib's standard fonts, so nothing has to be installed on the server.
 */

const ROJO = rgb(0.894, 0.129, 0.165);
const TINTA = rgb(0.11, 0.11, 0.11);
const GRIS = rgb(0.42, 0.42, 0.43);
const BORDE = rgb(0.9, 0.9, 0.9);
const A4: [number, number] = [595.28, 841.89];
const MARGEN = 48;

const EMPRESA = [
  "Grupo Gametrans, S.L.",
  "Av. Averroes nº 8, Edificio Acrópolis, 1ª planta, Mód. 106 · 41020 Sevilla",
  "Tel. 954 999 138 · WhatsApp 674 270 301 · administration@grupogametrans.com",
];

// Characters outside Latin-1 that the standard (WinAnsi) fonts can still draw.
const WINANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");
const limpiar = (s: string) =>
  [...s.replace(/→/g, "->").replace(/[\t\r]/g, " ")]
    .map((c) => (c === "\n" || (c.charCodeAt(0) >= 32 && c.charCodeAt(0) <= 255) || WINANSI_EXTRA.has(c) ? c : "?"))
    .join("");

class Lienzo {
  private pagina!: PDFPage;
  y = 0;
  private constructor(
    readonly doc: PDFDocument,
    readonly normal: PDFFont,
    readonly negrita: PDFFont,
    private readonly titulo: string,
  ) {}

  static async crear(titulo: string) {
    const doc = await PDFDocument.create();
    doc.setTitle(titulo);
    doc.setAuthor("Grupo Gametrans, S.L.");
    doc.setCreator("Sistema Gametrans");
    doc.setLanguage("es-ES");
    const l = new Lienzo(doc, await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold), titulo);
    l.nuevaPagina();
    return l;
  }

  get ancho() {
    return A4[0] - 2 * MARGEN;
  }

  nuevaPagina() {
    this.pagina = this.doc.addPage(A4);
    const [w, h] = A4;
    this.pagina.drawRectangle({ x: 0, y: h - 64, width: w, height: 64, color: ROJO });
    this.pagina.drawText("GRUPO GAMETRANS", { x: MARGEN, y: h - 30, size: 15, font: this.negrita, color: rgb(1, 1, 1) });
    this.pagina.drawText(limpiar(this.titulo.toUpperCase()), {
      x: MARGEN,
      y: h - 48,
      size: 10,
      font: this.normal,
      color: rgb(1, 1, 1),
    });
    EMPRESA.forEach((linea, i) =>
      this.pagina.drawText(limpiar(linea), { x: MARGEN, y: 34 - i * 10, size: 7.5, font: this.normal, color: GRIS }),
    );
    this.pagina.drawText(limpiar(`Página ${this.doc.getPageCount()}`), {
      x: A4[0] - MARGEN - 40,
      y: 34,
      size: 7.5,
      font: this.normal,
      color: GRIS,
    });
    this.y = h - 92;
  }

  private sitio(alto: number) {
    if (this.y - alto < 70) this.nuevaPagina();
  }

  lineas(texto: string, tam: number, fuente: PDFFont, ancho: number): string[] {
    const resultado: string[] = [];
    for (const parrafo of limpiar(texto).split("\n")) {
      let actual = "";
      for (const palabra of parrafo.split(" ")) {
        const prueba = actual ? `${actual} ${palabra}` : palabra;
        if (fuente.widthOfTextAtSize(prueba, tam) <= ancho || !actual) actual = prueba;
        else {
          resultado.push(actual);
          actual = palabra;
        }
      }
      resultado.push(actual);
    }
    return resultado;
  }

  texto(t: string, opts: { tam?: number; negrita?: boolean; color?: ReturnType<typeof rgb>; x?: number; ancho?: number } = {}) {
    const tam = opts.tam ?? 10;
    const fuente = opts.negrita ? this.negrita : this.normal;
    for (const linea of this.lineas(t, tam, fuente, opts.ancho ?? this.ancho)) {
      this.sitio(tam + 4);
      this.pagina.drawText(linea, { x: opts.x ?? MARGEN, y: this.y - tam, size: tam, font: fuente, color: opts.color ?? TINTA });
      this.y -= tam + 4;
    }
  }

  espacio(n = 10) {
    this.y -= n;
  }

  seccion(titulo: string) {
    this.sitio(40);
    this.espacio(8);
    this.texto(titulo, { tam: 11, negrita: true, color: ROJO });
    this.pagina.drawLine({
      start: { x: MARGEN, y: this.y },
      end: { x: A4[0] - MARGEN, y: this.y },
      thickness: 0.6,
      color: BORDE,
    });
    this.espacio(8);
  }

  /** Label/value rows in two columns. */
  datos(filas: [string, string | null | undefined][]) {
    for (const [etiqueta, valor] of filas) {
      const lineas = this.lineas(valor || "—", 10, this.normal, this.ancho - 150);
      this.sitio(lineas.length * 14 + 2);
      this.pagina.drawText(limpiar(etiqueta), { x: MARGEN, y: this.y - 10, size: 9, font: this.normal, color: GRIS });
      lineas.forEach((l, i) =>
        this.pagina.drawText(l, { x: MARGEN + 150, y: this.y - 10 - i * 14, size: 10, font: this.normal, color: TINTA }),
      );
      this.y -= lineas.length * 14 + 3;
    }
  }

  /** Simple table with wrapped cells. `anchos` are fractions of the usable width. */
  tabla(cabeceras: string[], anchos: number[], filas: string[][]) {
    const cols = anchos.map((a) => a * this.ancho);
    const dibujarFila = (celdas: string[], negrita: boolean) => {
      const fuente = negrita ? this.negrita : this.normal;
      const partidas = celdas.map((c, i) => this.lineas(c || "—", 8.5, fuente, cols[i] - 6));
      const alto = Math.max(...partidas.map((p) => p.length)) * 11 + 6;
      this.sitio(alto);
      let x = MARGEN;
      partidas.forEach((p, i) => {
        p.forEach((l, j) =>
          this.pagina.drawText(l, { x: x + 3, y: this.y - 11 - j * 11, size: 8.5, font: fuente, color: negrita ? GRIS : TINTA }),
        );
        x += cols[i];
      });
      this.y -= alto;
      this.pagina.drawLine({ start: { x: MARGEN, y: this.y }, end: { x: A4[0] - MARGEN, y: this.y }, thickness: 0.4, color: BORDE });
    };
    dibujarFila(cabeceras, true);
    for (const f of filas) dibujarFila(f, false);
  }

  recuadrosFirma(etiquetas: string[]) {
    this.sitio(100);
    this.espacio(24);
    const ancho = (this.ancho - 20 * (etiquetas.length - 1)) / etiquetas.length;
    etiquetas.forEach((e, i) => {
      const x = MARGEN + i * (ancho + 20);
      this.pagina.drawRectangle({ x, y: this.y - 70, width: ancho, height: 70, borderColor: BORDE, borderWidth: 1 });
      this.pagina.drawText(limpiar(e), { x: x + 6, y: this.y - 82, size: 8, font: this.normal, color: GRIS });
    });
    this.y -= 92;
  }

  guardar() {
    return this.doc.save();
  }
}

/* ────────────────────────────── Orden de carga ────────────────────────────── */

export type DatosOrdenPdf = {
  codigoOrden: string;
  codigoPorte: string;
  tipoServicio: string;
  fechaTransporte: Date;
  fechaEntrega: Date | null;
  fechaEmision: Date;
  observaciones: string | null;
  chofer: string | null;
  origen: string;
  destino: string;
  mercancia: string | null;
  matriculaTractora: string | null;
  matriculaRemolque: string | null;
  precioTransportista: string | null;
  transportista: { nombre: string; cif: string; domicilio: string | null; telefono: string | null; email: string } | null;
  cliente: { nombre: string; telefono: string; email: string; domicilioCargas: string | null };
  datosAdicionales: Record<string, unknown>;
};

/** RQF-009: the load order sent to the carrier (the client's price is internal and not printed). */
export async function pdfOrdenCarga(o: DatosOrdenPdf): Promise<Uint8Array> {
  const l = await Lienzo.crear(`Orden de carga ${o.codigoOrden}`);
  l.texto(`Orden de carga ${o.codigoOrden}`, { tam: 18, negrita: true });
  l.texto(`Porte ${o.codigoPorte} · emitida el ${fecha(o.fechaEmision)}`, { tam: 9, color: GRIS });

  l.seccion("Transportista");
  l.datos([
    ["Nombre / razón social", o.transportista?.nombre ?? "Pendiente de asignar"],
    ["CIF", o.transportista?.cif],
    ["Domicilio", o.transportista?.domicilio],
    ["Teléfono", o.transportista?.telefono],
    ["Correo electrónico", o.transportista?.email],
  ]);

  l.seccion("Servicio");
  l.datos([
    ["Tipo de servicio", o.tipoServicio],
    ["Recogida", `${o.origen} · ${fechaHora(o.fechaTransporte)}`],
    ["Entrega", `${o.destino}${o.fechaEntrega ? ` · ${fechaHora(o.fechaEntrega)}` : ""}`],
    ["Mercancía", o.mercancia],
  ]);
  if (o.observaciones) {
    l.seccion("Observaciones para el transportista");
    l.texto(o.observaciones);
  }

  l.seccion("Vehículo");
  l.datos([
    ["Chófer", o.chofer],
    ["Matrícula de la tractora", o.matriculaTractora],
    ["Matrícula del remolque", o.matriculaRemolque],
  ]);

  l.seccion("Cliente (cargador)");
  l.datos([
    ["Nombre / razón social", o.cliente.nombre],
    ["Teléfono", o.cliente.telefono],
    ["Correo electrónico", o.cliente.email],
    ["Domicilio de cargas", o.cliente.domicilioCargas],
  ]);

  const extra = Object.entries(o.datosAdicionales ?? {}).filter(([, v]) => v !== null && v !== "");
  if (extra.length) {
    l.seccion("Datos adicionales");
    l.datos(extra.map(([k, v]) => [k, String(v)]));
  }

  l.seccion("Condiciones económicas");
  l.datos([
    ["Precio del transportista", euros(o.precioTransportista)],
    ["Forma de pago", "Pagaré a 60 días, previa recepción de la factura y del albarán firmado"],
  ]);

  l.recuadrosFirma(["Firma y sello de Grupo Gametrans", "Conforme del transportista"]);
  return l.guardar();
}

/* ────────────────────────────────── Albarán ────────────────────────────────── */

export type DatosAlbaranPdf = {
  codigoAlbaran: string;
  codigoPorte: string;
  fecha: Date;
  mercancia: string;
  destinatario: string;
  participantes: string | null;
  origen: string;
  destino: string;
  cliente: string;
  transportista: string | null;
  datosAdicionales: Record<string, unknown>;
};

/** RQI-004: delivery note registered by staff (when there is no scanned copy). */
export async function pdfAlbaran(a: DatosAlbaranPdf): Promise<Uint8Array> {
  const l = await Lienzo.crear(`Albarán del porte ${a.codigoPorte}`);
  l.texto(`Albarán ${a.codigoAlbaran}`, { tam: 18, negrita: true });
  l.texto(`Porte ${a.codigoPorte}`, { tam: 9, color: GRIS });
  l.seccion("Entrega");
  l.datos([
    ["Fecha de entrega", fecha(a.fecha)],
    ["Mercancía", a.mercancia],
    ["Destinatario", a.destinatario],
    ["Origen", a.origen],
    ["Destino", a.destino],
  ]);
  l.seccion("Participantes");
  l.datos([
    ["Cliente", a.cliente],
    ["Transportista", a.transportista],
    ["Otros participantes", a.participantes],
  ]);
  const extra = Object.entries(a.datosAdicionales ?? {}).filter(([, v]) => v !== null && v !== "");
  if (extra.length) {
    l.seccion("Datos adicionales");
    l.datos(extra.map(([k, v]) => [k, String(v)]));
  }
  l.recuadrosFirma(["Firma del transportista", "Recibí conforme (destinatario)"]);
  return l.guardar();
}

/* ───────────────────────────── Informe de satisfacción ───────────────────────────── */

export type DatosInformePdf = {
  filtros: string;
  media: number | null;
  total: number;
  tasaRespuesta: number | null;
  porServicio: { servicio: string; media: number | null; total: number }[];
  comentarios: { fecha: Date; cliente: string; servicio: string; valoracion: number; comentario: string | null; porte: string }[];
};

/** CU-021 / RQG-026: report for management with averages (RQF-008) and every comment. */
export async function pdfInforme(i: DatosInformePdf): Promise<Uint8Array> {
  const l = await Lienzo.crear("Informe de satisfacción de clientes");
  l.texto("Informe de satisfacción de clientes", { tam: 18, negrita: true });
  l.texto(`Generado el ${fechaHora(new Date())} · ${i.filtros}`, { tam: 9, color: GRIS });

  l.seccion("Resumen");
  l.datos([
    ["Valoración media global", i.media === null ? "Sin encuestas" : `${i.media.toFixed(2).replace(".", ",")} / 5`],
    ["Encuestas recibidas", String(i.total)],
    ["Tasa de respuesta", i.tasaRespuesta === null ? "—" : `${Math.round(i.tasaRespuesta * 100)} %`],
  ]);

  l.seccion("Media por tipo de servicio");
  l.tabla(
    ["Tipo de servicio", "Valoración media", "Encuestas"],
    [0.5, 0.3, 0.2],
    i.porServicio.map((s) => [s.servicio, s.media === null ? "—" : `${s.media.toFixed(2).replace(".", ",")} / 5`, String(s.total)]),
  );

  l.seccion("Comentarios de los clientes");
  if (i.comentarios.length === 0) l.texto("No hay encuestas con los filtros elegidos.", { color: GRIS });
  else
    l.tabla(
      ["Fecha", "Porte", "Cliente", "Servicio", "Nota", "Comentario"],
      [0.11, 0.13, 0.18, 0.14, 0.07, 0.37],
      i.comentarios.map((c) => [fecha(c.fecha), c.porte, c.cliente, c.servicio, `${c.valoracion}/5`, c.comentario ?? ""]),
    );
  return l.guardar();
}
