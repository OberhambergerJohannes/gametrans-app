import { CabeceraPublica, PiePublico, SubnavCliente } from "@/components/sitio";

/** Client area (C4, C5, C8, E1b): public header plus the client bar. Access is checked by each page (Data Access Layer). */
export default function LayoutCliente({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CabeceraPublica />
      <SubnavCliente />
      <main id="contenido" className="flex flex-1 flex-col bg-fondo-alt">
        {children}
      </main>
      <PiePublico />
    </>
  );
}
