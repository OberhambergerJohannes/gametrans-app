import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Grupo Gametrans · Transporte de mercancías por carretera en toda España",
    template: "%s · Grupo Gametrans",
  },
  description:
    "Operador logístico en Sevilla desde hace más de 35 años. Cargas completas, grupajes y cargas parciales para fábricas y empresas. Pide tu porte en la web en unos minutos.",
  applicationName: "Grupo Gametrans",
  openGraph: { locale: "es_ES", type: "website", siteName: "Grupo Gametrans" },
};

export const viewport: Viewport = { themeColor: "#E4212A" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${inter.variable} ${montserrat.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
