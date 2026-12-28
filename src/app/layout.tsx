import type { Metadata, Viewport } from "next";
import { Overpass } from "next/font/google";
import Link from "next/link";
import { Preparar } from "@/componentes/Instalar";
import { Tope } from "@/componentes/Tope";
import { DEMO } from "@/lib/modo";
import "./globals.css";
import "./estilos/mapa.css";
import "./estilos/inicio.css";
import "./estilos/noticias.css";
import "./estilos/foro.css";
import "./estilos/paginas.css";

const letra = Overpass({ subsets: ["latin"], display: "swap", variable: "--letra" });

const url =
  process.env.NEXT_PUBLIC_URL_SITIO ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: DEMO ? { default: "Demostración de Iguazú Vivo, con datos de prueba", template: "%s · Demostración de Iguazú Vivo" } : { default: "Iguazú Vivo: qué pasa ahora en Puerto Iguazú", template: "%s · Iguazú Vivo" },
  description: DEMO ? "Versión de prueba: los avisos, el puente, el foro y las métricas tienen datos inventados. Las noticias y las farmacias de turno son reales." :
    "Cortes de luz y agua, accidentes y más en el mapa, avisados por los vecinos. También noticias locales, foro y la demora para cruzar a Foz.",
  openGraph: { siteName: "Iguazú Vivo", locale: "es_AR", type: "website" },
  appleWebApp: { title: "Iguazú Vivo", capable: true },
};

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={letra.variable}>
      <body>
        <a className="saltar" href="#contenido">Ir al contenido</a>
        <Tope />
        <main id="contenido">{children}</main>
        <footer>
          <span>Hecha por vecinos. No es una página oficial.</span>
          <nav aria-label="Información">
            <Link href="/farmacias">Farmacias de turno</Link>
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
