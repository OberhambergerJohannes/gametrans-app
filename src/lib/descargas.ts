import "server-only";

/** HTTP response for a generated or stored file. `inline` opens PDFs in the browser tab. */
export function respuestaArchivo(datos: Uint8Array | ArrayBuffer | string, nombre: string, tipo: string, inline = true) {
  const ascii = nombre.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");
  return new Response(datos as BodyInit, {
    headers: {
      "content-type": tipo,
      "content-disposition": `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nombre)}`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

