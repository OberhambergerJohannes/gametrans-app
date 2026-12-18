import { CabeceraPublica, PiePublico } from "@/components/sitio";

/** Public website (W1–W5, L1) and account screens (C1–C3, C7): shared header and footer. */
export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CabeceraPublica />
      <main id="contenido" className="flex flex-1 flex-col">
        {children}
      </main>
      <PiePublico />
    </>
  );
}
