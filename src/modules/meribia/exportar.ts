import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { fecha } from "@/lib/formato";
import { codigoOrden, codigoPorte, ETIQUETA_ESTADO, ETIQUETA_SERVICIO } from "@/modules/portes/codigos";

/**
 * CU-005 / RQNF-021: one row per load order (a groupage porte has several).
 * Meribia's import format is not documented yet (stability: low), so this is a
 * plain CSV — `;` separator, decimal comma and UTF-8 with BOM, which is what
 * Spanish Excel and most Spanish management software open directly. The
 * columns are defined in one place so they can be adapted once the client
 * confirms the exact format.
 */
const COLUMNAS = [
  "Porte",
  "Orden de carga",
  "Fecha de solicitud",
  "Estado",
  "Tipo de servicio",
  "Fecha de transporte",
  "Origen",
  "Destino",
  "Mercancía",
  "Cliente",
  "Teléfono cliente",
  "Correo cliente",
  "Domicilio oficinas",
  "Domicilio cargas",
  "Forma de pago",
  "Transportista",
  "CIF transportista",
  "Matrícula tractora",
  "Matrícula remolque",
  "Precio cliente",
  "Precio transportista",
] as const;

const celda = (v: string | null | undefined) => {
  const s = (v ?? "").replace(/\r?\n/g, " ");
  // Quote when needed and neutralise spreadsheet formulas (CSV injection).
  const seguro = /^(?:[=@\t\r]|[+-](?![\d\s]*$))/.test(s) ? `'${s}` : s;
  return /[;"\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
};

const importe = (v: string | null) => (v === null ? "" : Number(v).toFixed(2).replace(".", ","));

export async function csvMeribia(porteIds: number[]): Promise<{ csv: string; filas: number }> {
  const filas = porteIds.length
    ? await db()
        .select({
          porte: schema.portes,
          orden: schema.ordenesCarga,
          cliente: schema.clientes,
          transportista: schema.transportistas,
        })
        .from(schema.ordenesCarga)
        .innerJoin(schema.portes, eq(schema.portes.id, schema.ordenesCarga.porteId))
        .innerJoin(schema.clientes, eq(schema.clientes.id, schema.ordenesCarga.clienteId))
        .leftJoin(schema.transportistas, eq(schema.transportistas.id, schema.ordenesCarga.transportistaId))
        .where(inArray(schema.ordenesCarga.porteId, porteIds))
        .orderBy(asc(schema.portes.id), asc(schema.ordenesCarga.id))
    : [];

  const lineas = [COLUMNAS.join(";")];
  for (const { porte, orden, cliente, transportista } of filas) {
    lineas.push(
      [
        codigoPorte(porte.id, porte.creadoEn),
        codigoOrden(orden.id, orden.creadoEn),
        fecha(porte.creadoEn),
        ETIQUETA_ESTADO[porte.estadoActual],
        ETIQUETA_SERVICIO[orden.tipoServicio],
        fecha(orden.fechaTransporte),
        orden.origen,
        orden.destino,
        orden.mercancia,
        cliente.nombre,
        cliente.telefono,
        cliente.email,
        cliente.domicilioOficinas,
        cliente.domicilioCargas,
        cliente.formaPago,
        transportista?.nombre,
        transportista?.cif,
        orden.matriculaTractora,
        orden.matriculaRemolque,
        importe(orden.precioCliente),
        importe(orden.precioTransportista),
      ]
        .map(celda)
        .join(";"),
    );
  }
  return { csv: `﻿${lineas.join("\r\n")}\r\n`, filas: filas.length };
}
