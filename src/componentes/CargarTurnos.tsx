"use client";

import { useState } from "react";
import { mayuscula } from "@/lib/textos";
import { completar, diaCorto, diasDe, FARMACIAS, LISTA_FARMACIAS, mesDe, mesSiguiente, nombreMes, type FarmaciaId, type Mes, type Meses } from "@/lib/turnos";

/** Una vez por mes: se copia el cronograma que publica Giofarma. */
export function CargarTurnos({ turnos, ahora, ocupado, onGuardar }: { turnos: Meses; ahora: number; ocupado: boolean; onGuardar(mes: string, dias: Mes): Promise<boolean> }) {
  const este = mesDe(ahora);
  const meses = [este, mesSiguiente(este)];
  const [mes, setMes] = useState<string | null>(null);
  const [dias, setDias] = useState<Mes>([]);

  const llenos = (m: string) => (turnos[m] ?? []).filter(Boolean).length;
  function abrir(m: string) {
    setMes(m);
    setDias(Array.from({ length: diasDe(m) }, (_, i) => turnos[m]?.[i] ?? null));
  }

  return (
    <>
      <h2>Farmacias de turno</h2>
      <ul className="posts">
        {meses.map((m) => (
          <li key={m} className="post">
            <strong>{mayuscula(nombreMes(m))}</strong>
            <p className="nota">{llenos(m) === diasDe(m) ? "Está completo." : `Hay ${llenos(m)} de ${diasDe(m)} días cargados.`}</p>
            {mes !== m ? <button className="btn btn-borde" onClick={() => abrir(m)}>Cargar o corregir</button> : (
              <form className="turnos-mes" onSubmit={async (e) => { e.preventDefault(); if (await onGuardar(m, dias)) setMes(null); }}>
                <p className="nota">Elegí la del día 1 y tocá “Completar”: sigue el orden de siempre. Después comparalo con el cronograma, porque a veces cambia.</p>
                {dias.map((f, i) => {
                  const dia = `${m}-${String(i + 1).padStart(2, "0")}`;
                  return (
                    <label key={dia}>
                      <span>{diaCorto(dia)}</span>
                      <select value={f ?? ""} onChange={(e) => setDias(dias.map((x, j) => (j === i ? ((e.target.value || null) as FarmaciaId | null) : x)))}>
                        <option value="">Sin cargar</option>
                        {LISTA_FARMACIAS.map((id) => <option key={id} value={id}>{FARMACIAS[id].nombre}</option>)}
                      </select>
                    </label>
                  );
                })}
                <div className="botones">
                  <button type="button" className="btn btn-borde" disabled={!dias.some(Boolean)} onClick={() => setDias(completar(dias, dias.length))}>Completar</button>
                  <button className="btn btn-principal" disabled={ocupado}>Guardar</button>
                  <button type="button" className="btn btn-borde" onClick={() => setMes(null)}>Cancelar</button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
