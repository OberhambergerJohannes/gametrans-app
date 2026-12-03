import type { MetadataRoute } from "next";

const base = process.env.APP_URL ?? "https://gametrans.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/quienes-somos", "/contacto", "/solicitar-porte", "/aviso-legal"].map((ruta) => ({
    url: `${base}${ruta}`,
    changeFrequency: "monthly",
    priority: ruta === "" ? 1 : 0.7,
  }));
}
