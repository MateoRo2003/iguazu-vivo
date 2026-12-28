"use client";

import { duracion } from "@/lib/textos";
import type { Estado, Fila } from "@/lib/tipos";
import { haceCuanto, Minutos } from "./Minutos";
import { NOMBRE } from "./Puente";

/** Cuánto se tarda en cruzar. Si está en la fila, le recuerda avisar. */
export const FilaPuente = ({ estado, sinRed, ahora, fila, onVer }: { estado: Estado | null; sinRed: boolean; ahora: number; fila: Fila | null; onVer(): void }) => (
  <section className="fila">
    <div className="fila-titulo">
      <h2><button className="tapa" onClick={onVer}>Puente a Foz</button></h2>
      <span>{!fila && haceCuanto(estado, ahora)}</span>
    </div>
    {fila ? <p className="en-fila">En la fila {NOMBRE[fila.sentido]} hace {duracion(ahora - fila.entro)}. <b>Avisá cuando cruces</b></p> : <Minutos estado={estado} sinRed={sinRed} ahora={ahora} />}
  </section>
);
