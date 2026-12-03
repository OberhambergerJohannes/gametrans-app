import Link from "next/link";

/** W1 Inicio — infrastructure placeholder; the full screen is built in the UI phase. */
export default function Inicio() {
  return (
    <main className="flex-1">
      <header className="border-b border-borde">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="leading-tight">
            <span className="block font-display text-lg font-semibold tracking-wide">GRUPO GAMETRANS</span>
            <span className="block text-xs text-gris">Operador logístico · Sevilla</span>
          </Link>
          <Link
            href="/solicitar-porte"
            className="rounded-boton bg-marca px-5 py-2.5 text-sm font-semibold text-white hover:bg-marca-hover"
          >
            Solicitar porte
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
        <p className="mb-5 inline-block rounded-full bg-marca-suave px-3 py-1 text-xs font-semibold text-marca">
          ● Operador logístico en Sevilla desde hace más de 35 años
        </p>
        <h1 className="max-w-2xl text-4xl font-bold leading-tight sm:text-5xl">
          Transporte de mercancías por carretera en toda España
        </h1>
        <p className="mt-6 max-w-xl text-lg text-tinta-suave">
          Organizamos cargas completas, grupajes y cargas parciales para fábricas y empresas. Pide tu porte en la
          web en unos minutos o llámanos y lo apuntamos nosotros.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/solicitar-porte"
            className="rounded-boton bg-marca px-5 py-3 font-semibold text-white hover:bg-marca-hover"
          >
            Solicitar porte →
          </Link>
          <a
            href="https://wa.me/34674270301"
            className="rounded-boton bg-whatsapp px-5 py-3 font-semibold text-white hover:opacity-90"
          >
            WhatsApp 674 270 301
          </a>
          <a href="tel:+34954999138" className="rounded-boton border border-borde px-5 py-3 font-semibold">
            954 999 138
          </a>
        </div>
      </section>

      <footer className="mt-auto bg-pie py-8 text-sm text-white/80">
        <div className="mx-auto max-w-6xl px-6">© 2026 Grupo Gametrans, S.L.</div>
      </footer>
    </main>
  );
}
