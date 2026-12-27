"use client";

import { useEffect, useRef } from "react";
import type { NombreIcono } from "@/lib/iconos";
import { Icono } from "./Icono";

const PASOS: { icono: NombreIcono; titulo: string; texto: string }[] = [
  { icono: "tocar", titulo: "Tocá una calle", texto: "O buscala por el nombre, con su esquina. Avisá qué pasa (corte de luz, accidente, bache y más) o escribí en el foro sobre esa calle." },
  { icono: "aduana", titulo: "Tocá la aduana", texto: "Ves cuánto se tarda en cruzar a Foz y en volver. Si estás en la fila, avisá." },
  { icono: "filtros", titulo: "Elegí qué ver", texto: "El botón al lado del buscador te deja ver un solo barrio o un solo problema, y sumar farmacias, escuelas y los nombres de los barrios." },
  { icono: "pulgar", titulo: "Confirmá lo que ves", texto: "Tocá un ícono y decí si sigue así o ya no está. Un número junta varios avisos: tocalo para acercarte. De cerca también aparecen los baches, la basura y lo del foro." },
  { icono: "foro", titulo: "Usá el foro", texto: "Leer es libre, sin cuenta. Para preguntar, publicar una mascota perdida o buscar trabajo entrás con Google, y podés aparecer como anónimo. Para avisar en el mapa no hace falta cuenta." },
];

export function Pasos() {
  return (
    <ul className="guia-pasos">
      {PASOS.map((p) => (
        <li key={p.titulo}>
          <span><Icono n={p.icono} /></span>
          <p><strong>{p.titulo}</strong>{p.texto}</p>
        </li>
      ))}
    </ul>
  );
}

/** Se muestra la primera vez que alguien entra. */
export function Guia({ onCerrar }: { onCerrar(): void }) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!d.current!.open) d.current!.showModal();
    // Si el foco va solo, cae en el botón de abajo y la guía se abre por el final
    d.current!.querySelector("h2")!.focus();
  }, []);
  return (
    <dialog ref={d} className="guia" aria-labelledby="titulo-guia" onClose={onCerrar}>
      <h2 id="titulo-guia" tabIndex={-1}>Qué pasa ahora en Iguazú</h2>
      <p>Lo avisan los vecinos, en el momento.</p>
      <Pasos />
      <button className="btn btn-principal" autoFocus onClick={() => d.current!.close()}>Empezar</button>
    </dialog>
  );
}
