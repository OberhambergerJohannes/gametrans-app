import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioAcceso } from "@/components/formularios-cuenta";
import { Tarjeta } from "@/components/ui";

export const metadata: Metadata = { title: "Iniciar sesión", robots: { index: false } };

/** C1 Iniciar sesión — CU-011. Clients go to C4, staff to G1 (RQG-004). */
export default function Acceder({ searchParams }: PageProps<"/acceder">) {
  return (
    <div className="flex flex-1 items-start justify-center bg-fondo-alt px-4 py-12">
      <Tarjeta className="w-full max-w-sm">
        <h1 className="mb-5 text-center text-2xl font-bold">Iniciar sesión</h1>
        <Suspense fallback={<FormularioAcceso />}>
          <ConDestino searchParams={searchParams} />
        </Suspense>
      </Tarjeta>
    </div>
  );
}

async function ConDestino({ searchParams }: { searchParams: PageProps<"/acceder">["searchParams"] }) {
  const { siguiente } = await searchParams;
  return <FormularioAcceso siguiente={typeof siguiente === "string" ? siguiente : undefined} />;
}
