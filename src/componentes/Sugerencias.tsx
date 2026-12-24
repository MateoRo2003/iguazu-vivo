"use client";

import { useState } from "react";
import type { Resultado } from "@/lib/buscar";
import { iconoCapa, nombreCapa, type Capa } from "@/lib/filtros";
import { BARRIOS_SUGERIDOS, CALLES_SUGERIDAS, guardarRecientes, leerRecientes } from "@/lib/sugerencias";
import { ICONOS } from "./Buscador";
import { Icono } from "./Icono";

const iconoDe = (r: Resultado) => (r.tipo === "capa" ? iconoCapa(r.capa) : ICONOS[r.tipo]);

function Grupo({ titulo, extra, children }: { titulo: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="grupo">
      <div className="grupo-titulo"><h3>{titulo}</h3>{extra}</div>
      <div className="esquinas">{children}</div>
    </section>
  );
}

/** Para elegir sin escribir: lo que ya buscó, lo que pasa ahora, y las calles y lugares más conocidos. */
export function Sugerencias({ ahora, onElegir }: {
  /** Lo que hay en el mapa en este momento, con cuántos. */
  ahora: { capa: Capa; n: number }[];
  onElegir(r: Resultado): void;
}) {
  const [recientes, setRecientes] = useState(leerRecientes);
  const boton = (r: Resultado, texto = r.nombre, n?: number) => (
    <button key={`${r.tipo}|${r.nombre}`} type="button" className="chip" onClick={() => onElegir(r)}>
      <Icono n={iconoDe(r)} /> {texto}{n !== undefined && <b className="cuenta">{n}</b>}
    </button>
  );
  return (
    <>
      {recientes.length > 0 && (
        <Grupo titulo="Buscaste hace poco" extra={<button type="button" className="enlace" onClick={() => { guardarRecientes([]); setRecientes([]); }}>Borrar</button>}>
          {recientes.map((r) => boton(r))}
        </Grupo>
      )}
      {ahora.length > 0 && (
        <Grupo titulo="Ahora en el mapa">
          {ahora.map(({ capa, n }) => boton({ tipo: "capa", nombre: nombreCapa(capa), detalle: "", capa }, undefined, n))}
        </Grupo>
      )}
      <Grupo titulo="Lugares">
        {boton({ tipo: "puente", nombre: "Aduana y puente a Foz", detalle: "" })}
        {BARRIOS_SUGERIDOS.map((b) => boton({ tipo: "barrio", nombre: b.nombre, detalle: "", id: b.id }))}
      </Grupo>
      <Grupo titulo="Calles">
        {CALLES_SUGERIDAS.map((nombre) => boton({ tipo: "calle", nombre, detalle: "" }, nombre.replace(/^Avenida /, "Av. ")))}
      </Grupo>
    </>
  );
}
