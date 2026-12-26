"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Icono } from "./Icono";

/** Tocar “Mapa” estando en el mapa vuelve a mostrar toda la ciudad. */
export const VER_TODO = "ver-todo";

const ICONOS = { mapa: "mapa", noticias: "noticias", avisar: "mas", foro: "foro", mas: "menu" } as const;
type Clave = keyof typeof ICONOS;

const ITEMS: { clave: Clave; texto: string; href: string }[] = [
  { clave: "mapa", texto: "Mapa", href: "/" },
  { clave: "noticias", texto: "Noticias", href: "/noticias" },
  { clave: "avisar", texto: "Avisar", href: "/?ver=reportar" },
  { clave: "foro", texto: "Foro", href: "/foro" },
  { clave: "mas", texto: "Más", href: "/mas" },
];

function activo(ruta: string, ver: string | null): Clave | null {
  if (ruta === "/") return ver === "reportar" || ver === "marcar" ? "avisar" : "mapa";
  if (ruta === "/noticias") return "noticias";
  if (ruta.startsWith("/foro")) return "foro";
  return "mas";
}

function Items({ ruta, ver }: { ruta: string; ver: string | null }) {
  const actual = activo(ruta, ver);
  return (
    <nav className="barra" aria-label="Secciones">
      {ITEMS.map(({ clave, texto, href }) => (
        // Entre pantallas del mapa no se apilan pasos: volver sale de la hoja, no la reabre
        <Link key={clave} href={href} replace={ruta === "/" && (href === "/" || href.startsWith("/?"))} className={clave === "avisar" ? clave : undefined} aria-current={actual === clave ? "page" : undefined}
          onClick={clave === "mapa" ? () => dispatchEvent(new Event(VER_TODO)) : undefined}
        >
          <Icono n={ICONOS[clave]} />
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
