import type { Contenidos } from "@/modules/contenidos/predeterminados";
import { cx } from "./ui";

/**
 * Interactive map (RQG-029) from OpenStreetMap: no API key and no cookies
 * (RQNF-011), so it needs no consent banner.
 */
export function Mapa({ mapa, className }: { mapa: Contenidos["contacto"]["mapa"]; className?: string }) {
  const { lat, lon, consulta } = mapa;
  if (lat === null || lon === null) {
    return (
      <a
        href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(consulta)}`}
        className={cx("flex items-center justify-center rounded-tarjeta bg-fondo-alt p-6 text-sm font-semibold text-marca", className)}
      >
        Ver la ubicación en el mapa
      </a>
    );
  }
  const d = 0.006;
  const bbox = [lon - d * 1.6, lat - d, lon + d * 1.6, lat + d].map((n) => n.toFixed(5)).join(",");
  return (
    <div className={cx("overflow-hidden rounded-tarjeta border border-borde", className)}>
      <iframe
        title="Mapa con la ubicación de Grupo Gametrans"
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lon}`}
        className="h-full min-h-64 w-full"
        loading="lazy"
        referrerPolicy="no-referrer"
      />
      <a
        href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`}
        className="block border-t border-borde bg-white px-3 py-2 text-xs font-semibold text-marca hover:underline"
        target="_blank"
        rel="noopener noreferrer"
      >
        Ver mapa más grande ↗
      </a>
    </div>
  );
}
