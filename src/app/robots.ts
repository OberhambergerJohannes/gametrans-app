import type { MetadataRoute } from "next";

const base = process.env.APP_URL ?? "https://gametrans.vercel.app";

/** RQNF-014: public pages indexable; private areas and machine endpoints are not. */
export default function robots(): MetadataRoute.Robots {
  const produccion = process.env.VERCEL_ENV === "production";
  return {
    rules: produccion
      ? { userAgent: "*", allow: "/", disallow: ["/gestion", "/mis-portes", "/mi-cuenta", "/api", "/auth"] }
      : { userAgent: "*", disallow: "/" },
    sitemap: `${base}/sitemap.xml`,
  };
}
