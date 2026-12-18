import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { type CampoContenido, FormularioContenido } from "@/components/formularios-varios";
import { Cargando } from "@/components/ui";
import { obtenerContenidos } from "@/modules/contenidos/contenidos";
import type { Contenidos } from "@/modules/contenidos/predeterminados";
import { ETIQUETA_SERVICIO } from "@/modules/portes/codigos";
import { exigirEmpleado } from "@/modules/usuarios/sesion";

export const metadata: Metadata = { title: "Contenidos de la web" };

/** CU-015 / RQNF-022: staff edit the public website without a developer. */
export default function ContenidosWeb() {
  return (
    <>
      <h1 className="mb-2 text-3xl font-bold sm:text-4xl">Contenidos de la web</h1>
      <p className="mb-6 text-tinta-suave">
        Los cambios se publican al guardar cada sección.{" "}
        <Link href="/" target="_blank" className="font-semibold text-marca">
          Ver la web
        </Link>
      </p>
      <Suspense fallback={<Cargando />}>
        <Secciones />
      </Suspense>
    </>
  );
}

function secciones(c: Contenidos): { clave: keyof Contenidos; titulo: string; campos: CampoContenido[] }[] {
  return [
    {
      clave: "empresa",
      titulo: "Empresa",
      campos: [
        { nombre: "nombre", etiqueta: "Nombre comercial", valor: c.empresa.nombre },
        { nombre: "razonSocial", etiqueta: "Razón social", valor: c.empresa.razonSocial },
        { nombre: "lema", etiqueta: "Lema", valor: c.empresa.lema },
        { nombre: "aniosExperiencia", etiqueta: "Años de experiencia", valor: String(c.empresa.aniosExperiencia) },
      ],
    },
    {
      clave: "contacto",
      titulo: "Contacto",
      campos: [
        { nombre: "direccion", etiqueta: "Dirección", valor: c.contacto.direccion },
        { nombre: "telefonos", etiqueta: "Teléfonos", valor: c.contacto.telefonos.join(", "), ayuda: "Separados por comas; el primero es el de Tráfico." },
        { nombre: "whatsapp", etiqueta: "WhatsApp", valor: c.contacto.whatsapp },
        { nombre: "email", etiqueta: "Correo electrónico", valor: c.contacto.email },
        { nombre: "indicaciones", etiqueta: "Cómo llegar", valor: c.contacto.indicaciones, largo: true },
        { nombre: "mapa.consulta", etiqueta: "Mapa: dirección a buscar", valor: c.contacto.mapa.consulta },
        { nombre: "mapa.lat", etiqueta: "Mapa: latitud", valor: c.contacto.mapa.lat === null ? "" : String(c.contacto.mapa.lat) },
        { nombre: "mapa.lon", etiqueta: "Mapa: longitud", valor: c.contacto.mapa.lon === null ? "" : String(c.contacto.mapa.lon) },
      ],
    },
    {
      clave: "inicio",
      titulo: "Página de inicio",
      campos: [
        { nombre: "etiqueta", etiqueta: "Etiqueta sobre el titular", valor: c.inicio.etiqueta },
        { nombre: "titular", etiqueta: "Titular", valor: c.inicio.titular },
        { nombre: "subtitulo", etiqueta: "Subtítulo", valor: c.inicio.subtitulo, largo: true },
        { nombre: "ventajas", etiqueta: "Ventajas", valor: c.inicio.ventajas.join("\n"), largo: true, ayuda: "Una por línea (máximo 6)." },
        ...c.inicio.pasos.flatMap((p, i) => [
          { nombre: `pasos.${i}.titulo`, etiqueta: `Paso ${i + 1}: título`, valor: p.titulo },
          { nombre: `pasos.${i}.texto`, etiqueta: `Paso ${i + 1}: texto`, valor: p.texto },
        ]),
      ],
    },
    {
      clave: "servicios",
      titulo: "Servicios",
      campos: c.servicios.flatMap((s, i) => [
        { nombre: `${i}.titulo`, etiqueta: `${ETIQUETA_SERVICIO[s.tipo]}: nombre`, valor: s.titulo },
        { nombre: `${i}.texto`, etiqueta: `${ETIQUETA_SERVICIO[s.tipo]}: descripción`, valor: s.texto, largo: true },
      ]),
    },
    {
      clave: "quienes_somos",
      titulo: "Quiénes somos",
      campos: [
        { nombre: "subtitulo", etiqueta: "Subtítulo", valor: c.quienes_somos.subtitulo },
        { nombre: "parrafos", etiqueta: "Texto", valor: c.quienes_somos.parrafos.join("\n\n"), largo: true, ayuda: "Separa los párrafos con una línea en blanco." },
        ...c.quienes_somos.valores.flatMap((v, i) => [
          { nombre: `valores.${i}.titulo`, etiqueta: `Valor ${i + 1}`, valor: v.titulo },
          { nombre: `valores.${i}.texto`, etiqueta: `Valor ${i + 1}: descripción`, valor: v.texto },
        ]),
        {
          nombre: "departamentos",
          etiqueta: "Departamentos",
          valor: c.quienes_somos.departamentos.map((d) => `${d.nombre}: ${d.texto}`).join("\n"),
          largo: true,
          ayuda: "Uno por línea: «Nombre: descripción».",
        },
      ],
    },
    {
      clave: "legal",
      titulo: "Textos legales",
      campos: [
        { nombre: "aviso", etiqueta: "Aviso legal", valor: c.legal.aviso, largo: true },
        { nombre: "privacidad", etiqueta: "Política de privacidad", valor: c.legal.privacidad, largo: true },
        { nombre: "cookies", etiqueta: "Política de cookies", valor: c.legal.cookies, largo: true },
      ],
    },
  ];
}

async function Secciones() {
  await exigirEmpleado("/gestion/contenidos");
  const c = await obtenerContenidos();
  return (
    <div className="space-y-4">
      {secciones(c).map((s) => (
        <details key={s.clave} className="group rounded-tarjeta border border-borde bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between p-5 font-display text-lg font-semibold [&::-webkit-details-marker]:hidden">
            {s.titulo}
            <span className="text-sm font-semibold text-marca group-open:hidden">Editar</span>
          </summary>
          <div className="border-t border-borde p-5">
            <FormularioContenido clave={s.clave} campos={s.campos} />
          </div>
        </details>
      ))}
    </div>
  );
}
