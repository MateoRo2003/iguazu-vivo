import Link from "next/link";
import type { ReactNode } from "react";
import { Icono } from "./Icono";
import { Demo } from "./Marca";

/** El título de la página. Con `volver` lleva la flecha: es una pantalla de adentro de otra. */
export const Cabecera = ({ titulo, volver, children }: { titulo: ReactNode; volver?: string; children?: ReactNode }) => (
  <div className={`cabecera ${volver ? "con-volver" : ""}`}>
    {volver && <Link href={volver} className="volver" aria-label="Volver"><Icono n="volver" /></Link>}
    <h1>{titulo}</h1>
    <Demo />
    {children}
  </div>
);
