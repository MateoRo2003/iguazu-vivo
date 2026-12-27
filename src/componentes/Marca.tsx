"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icono } from "./Icono";

/** Las pantallas que se abren desde “Más”: en el teléfono, arriba va el botón para volver. */
const DE_MAS = ["/mas/", "/farmacias", "/telefonos", "/metricas", "/reclamar", "/sugerencias", "/terminos", "/privacidad", "/contacto", "/moderar"];

export function Marca() {
  const ruta = usePathname();
  const volver = DE_MAS.some((r) => ruta.startsWith(r));
  return (
    <>
      {volver && <Link href="/mas" className="volver"><Icono n="izquierda" /> Más</Link>}
      <Link href="/" className={volver ? "marca solo-ancho" : "marca"}>Iguazú Vivo</Link>
    </>
  );
}
