import type { Metadata } from "next";
import { CabeceraGestion, MenuGestion } from "@/components/gestion";
import { PiePublico } from "@/components/sitio";

export const metadata: Metadata = {
  title: { default: "Gestión interna", template: "%s · Gestión Gametrans" },
  robots: { index: false, follow: false },
};

/**
 * Internal panel (G1–G7). The proxy redirects anyone who is not staff, and
 * every page and action checks the role again on the server (REGN-009, RQNF-010).
 */
export default function LayoutGestion({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CabeceraGestion />
      <MenuGestion />
      <main id="contenido" className="flex flex-1 flex-col bg-fondo-alt">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">{children}</div>
      </main>
      <PiePublico />
    </>
  );
}
