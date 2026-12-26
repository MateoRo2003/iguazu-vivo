import type { Metadata } from "next";
import Link from "next/link";
import { Pasos } from "@/componentes/Guia";

export const metadata: Metadata = { title: "Cómo se usa" };

export default function ComoSeUsa() {
  return (
    <div className="columna">
      <h1>Cómo se usa</h1>
      <div className="tarjeta"><Pasos /></div>
      <Link className="btn btn-principal" href="/">Ir al mapa</Link>
    </div>
  );
}
