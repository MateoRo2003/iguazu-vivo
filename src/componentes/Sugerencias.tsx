"use client";

import { useState } from "react";
import type { Resultado } from "@/lib/buscar";
import { BARRIOS_SUGERIDOS, CALLES_SUGERIDAS, guardarRecientes, leerRecientes } from "@/lib/sugerencias";
import { abreviar } from "@/lib/textos";
import { iconoDe } from "./Buscador";
import { Renglon } from "./Menu";
import type { Turno } from "./Turno";

const Indice = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => <section className="grupo"><h3>{titulo}</h3><ul className="indice">{children}</ul></section>;

/** Para elegir sin escribir: dónde está, lo que ya buscó, y las calles y los barrios que más se nombran. */
export function Sugerencias({ turno, onUbicarme, onElegir }: {
  turno: Turno | null;
  onUbicarme(): void; onElegir(r: Resultado): void;
}) {
  const [recientes, setRecientes] = useState(leerRecientes);
  const uno = (r: Resultado, texto = r.nombre) => <li key={`${r.tipo}|${r.nombre}`}><button type="button" onClick={() => onElegir(r)}>{texto}</button></li>;
  return (
    <>
      <ul className="renglones">
        <Renglon icono="ubicar" titulo="Usar mi ubicación" onClick={onUbicarme} />
        <Renglon icono="farmacia" clase="de-turno" titulo={turno?.que ?? "Farmacia de turno"} detalle={turno?.farmacia.nombre} onClick={() => onElegir({ tipo: "turno", nombre: "Farmacia de turno", detalle: "" })} />
        <Renglon icono="puente" titulo="Aduana y puente a Foz" onClick={() => onElegir({ tipo: "puente", nombre: "Aduana y puente a Foz", detalle: "" })} />
      </ul>
      {recientes.length > 0 && (
        <section className="grupo">
          <div className="grupo-titulo"><h3>Buscaste hace poco</h3><button type="button" className="enlace" onClick={() => { guardarRecientes([]); setRecientes([]); }}>Borrar</button></div>
          <ul className="renglones">{recientes.map((r) => <Renglon key={`${r.tipo}|${r.nombre}`} icono={iconoDe(r)} titulo={abreviar(r.nombre)} onClick={() => onElegir(r)} />)}</ul>
        </section>
      )}
      <Indice titulo="Calles">{CALLES_SUGERIDAS.map((nombre) => uno({ tipo: "calle", nombre, detalle: "" }, abreviar(nombre)))}</Indice>
      <Indice titulo="Barrios">{BARRIOS_SUGERIDOS.map((b) => uno({ tipo: "barrio", nombre: b.nombre, detalle: "", id: b.id }))}</Indice>
      <p className="nota">También podés escribir una esquina, como “Misiones y Brasil”.</p>
    </>
  );
}
