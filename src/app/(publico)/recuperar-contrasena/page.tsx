import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormularioRecuperar } from "@/components/formularios-cuenta";
import { Aviso, Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Recuperar contraseña", robots: { index: false } };

/** C3 Recuperar contraseña, paso 1 — CU-011, RQG-003. */
export default function RecuperarContrasena({ searchParams }: PageProps<"/recuperar-contrasena">) {
  return (
    <div className="flex flex-1 items-start justify-center bg-fondo-alt px-4 py-12">
      <div className="w-full max-w-md">
        <h1 className="mb-5 text-2xl font-bold">Recuperar contraseña</h1>
        <Suspense fallback={null}>
          <EnlaceCaducado searchParams={searchParams} />
        </Suspense>
        <Tarjeta>
          <h2 className="font-bold">Paso 1: solicita el enlace</h2>
          <p className="mt-1 mb-4 text-sm text-tinta-suave">
            Introduce el correo electrónico de tu cuenta y te enviaremos un enlace para elegir una contraseña nueva.
          </p>
          <FormularioRecuperar />
        </Tarjeta>
        <p className="mt-6 text-center text-sm">
          <Link href="/acceder" className="font-semibold text-marca hover:underline">
            Volver a iniciar sesión
          </Link>
        </p>
      </div>
    </div>
  );
}

async function EnlaceCaducado({ searchParams }: { searchParams: PageProps<"/recuperar-contrasena">["searchParams"] }) {
  const { error } = await searchParams;
  if (error !== "enlace") return null;
  return <Aviso className="mb-4">El enlace no es válido o ha caducado. Solicita uno nuevo.</Aviso>;
}
