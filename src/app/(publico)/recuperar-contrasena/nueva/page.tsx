import type { Metadata } from "next";
import { FormularioNuevaContrasena } from "@/components/formularios-cuenta";
import { Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Nueva contraseña", robots: { index: false } };

/** C3 Recuperar contraseña, paso 2 — reached from the email link (/auth/confirm opens the session). */
export default function NuevaContrasena() {
  return (
    <div className="flex flex-1 items-start justify-center bg-fondo-alt px-4 py-12">
      <Tarjeta className="w-full max-w-md">
        <h1 className="text-2xl font-bold">Paso 2: nueva contraseña</h1>
        <p className="mt-1 mb-4 text-sm text-tinta-suave">Elige la contraseña con la que entrarás a partir de ahora.</p>
        <FormularioNuevaContrasena />
      </Tarjeta>
    </div>
  );
}
