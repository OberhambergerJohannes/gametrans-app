import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioRegistro } from "@/components/formularios-cuenta";
import { Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Crear cuenta", robots: { index: false } };

/** C2 Crear cuenta — CU-011, RQG-002. */
export default function CrearCuenta({ searchParams }: PageProps<"/crear-cuenta">) {
  return (
    <div className="flex flex-1 items-start justify-center bg-fondo-alt px-4 py-12">
      <Tarjeta className="w-full max-w-2xl">
        <h1 className="mb-5 text-2xl font-bold">Crear cuenta</h1>
        <Suspense fallback={<FormularioRegistro />}>
          <Formulario searchParams={searchParams} />
        </Suspense>
      </Tarjeta>
    </div>
  );
}

async function Formulario({ searchParams }: { searchParams: PageProps<"/crear-cuenta">["searchParams"] }) {
  const { email, vincular } = await searchParams;
  return (
    <FormularioRegistro
      email={typeof email === "string" ? email.slice(0, 200) : undefined}
      vincular={typeof vincular === "string" ? vincular.slice(0, 80) : undefined}
    />
  );
}
