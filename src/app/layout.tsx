import type { Metadata, Viewport } from "next";
import { Overpass } from "next/font/google";
import Link from "next/link";
import { Barra } from "@/componentes/Barra";
import { Preparar } from "@/componentes/Instalar";
import "./globals.css";

const letra = Overpass({ subsets: ["latin"], display: "swap", variable: "--letra" });

const url =
  process.env.NEXT_PUBLIC_URL_SITIO ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: { default: "Iguazú Vivo: fila del puente y cortes en el mapa", template: "%s · Iguazú Vivo" },
  description:
    "Cuánto se tarda ahora en cruzar el puente a Foz, y qué pasa en las calles de Puerto Iguazú: cortes de luz y agua, accidentes y más. Lo avisan los vecinos.",
  openGraph: { siteName: "Iguazú Vivo", locale: "es_AR", type: "website" },
  appleWebApp: { title: "Iguazú Vivo", capable: true },
};

export const viewport: Viewport = { themeColor: "#0a5c36", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={letra.variable}>
      <body>
        <header>
          <Link href="/" className="marca">Iguazú Vivo</Link>
          <Barra />
        </header>
        <main>{children}</main>
        <footer>
          <span>De vecinos, no oficial</span>
          <nav aria-label="Información">
            <Link href="/noticias">Noticias</Link>
            <Link href="/telefonos">Teléfonos</Link>
            <Link href="/metricas">Métricas</Link>
            <Link href="/terminos">Reglas</Link>
            <Link href="/privacidad">Privacidad</Link>
            <Link href="/sugerencias">Sugerencias</Link>
            <Link href="/contacto">Contacto</Link>
          </nav>
        </footer>
        <Preparar />
      </body>
    </html>
  );
}
