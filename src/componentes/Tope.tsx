"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { Barra } from "./Barra";
import { Icono } from "./Icono";
import { Demo, Marca } from "./Marca";
import { abrirVista } from "./vista";

/** Lo de arriba en la computadora. En el teléfono queda solo la barra, que va abajo. */
export function Tope() {
  const enElMapa = usePathname() === "/";
  /** Estando en el mapa se abre ahí mismo, y volver la cierra. Con Ctrl o Shift, el navegador hace lo suyo. */
  const abrir = (ver: string) => (e: MouseEvent) => {
    if (!enElMapa || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    abrirVista({ ver });
  };
  return (
    <header className="tope">
      <div className="tope-marca"><Marca /><Demo largo /></div>
      <Barra />
      <div className="tope-acciones">
        <Link className="tope-buscar" href="/?ver=buscar" onClick={abrir("buscar")}><Icono n="buscar" /> Buscar calle o barrio</Link>
        <Link className="btn btn-principal chico" href="/?ver=reportar" onClick={abrir("reportar")}><Icono n="mas" /> Avisar</Link>
      </div>
    </header>
  );
}
