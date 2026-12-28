"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Icono } from "./Icono";

/** Tocar “Mapa” estando en el mapa vuelve a mostrar toda la ciudad. */
export const VER_TODO = "ver-todo";

const ITEMS = [
  { clave: "mapa", texto: "Mapa", href: "/" },
  { clave: "noticias", texto: "Noticias", href: "/noticias" },
  { clave: "foro", texto: "Foro", href: "/foro" },
  { clave: "menu", texto: "Más", href: "/mas" },
] as const;
type Clave = (typeof ITEMS)[number]["clave"];

function activo(ruta: string): Clave {
  if (ruta === "/") return "mapa";
  if (ruta === "/noticias") return "noticias";
  return ruta.startsWith("/foro") ? "foro" : "menu";
}

/** En el teléfono, lo que se abre desde una lista ocupa toda la pantalla y se sale con la flecha. */
const aPantallaEntera = (ruta: string, ver: string | null) => (ruta === "/" ? ver !== null && ver !== "avisos" : /^\/foro\/./.test(ruta));

function Items({ ruta, ver }: { ruta: string; ver: string | null }) {
  const actual = activo(ruta);
  return (
    <nav className={`barra ${aPantallaEntera(ruta, ver) ? "no-movil" : ""}`} aria-label="Secciones">
      {ITEMS.map(({ clave, texto, href }) => (
        // En el mapa no se apilan pasos: volver sale de lo que se estaba mirando, no lo reabre
        <Link key={clave} href={href} replace={ruta === "/" && href === "/"} aria-current={actual === clave ? "page" : undefined}
          onClick={clave === "mapa" ? () => dispatchEvent(new Event(VER_TODO)) : undefined}
        >
          <Icono n={clave} />
          {texto}
        </Link>
      ))}
    </nav>
  );
}

function ConRuta() {
  return <Items ruta={usePathname()} ver={useSearchParams().get("ver")} />;
}

export const Barra = () => (
  <Suspense fallback={<Items ruta="/" ver={null} />}>
    <ConRuta />
  </Suspense>
);
