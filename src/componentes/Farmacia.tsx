"use client";

import { compartir } from "@/lib/cliente";
import { barrioPorId } from "@/lib/barrios";
import { lugarPorId } from "@/lib/lugares";
import { HORA } from "@/lib/tipos";
import { deTurno, FARMACIAS, SIEMPRE_ABIERTA, type Meses } from "@/lib/turnos";
import { Renglon } from "./Menu";
import { Titulo } from "./Titulo";
import { BotonesTurno, turnoDe } from "./Turno";

interface Props {
  meses: Meses | "falla" | null;
  ahora: number;
}

/** La de turno en el mapa, con cómo ir y la que sigue. */
export function VerFarmacia({ meses, ahora, onSitio, onCerrar }: Props & { onSitio(id: string): void; onCerrar(): void }) {
  if (!meses)
    return (
      <>
        <Titulo onVolver={onCerrar}>Farmacia de turno</Titulo>
        <i className="hueso" style={{ width: "60%" }} /><i className="hueso" style={{ width: "80%" }} />
      </>
    );
  const { farmacia, que, hasta, sabida } = turnoDe(meses, ahora);
  const barrio = barrioPorId(lugarPorId(farmacia.sitio)?.barrio ?? null)?.nombre;
  const sigue = meses === "falla" ? undefined : deTurno(meses, ahora).siguen[0];
  const otra = sigue && FARMACIAS[sigue.farmacia];
  // Cambia a las 8: de madrugada, la que sigue entra hoy
  const falta = sigue ? (sigue.desde - ahora) / HORA : 0;
  const cuando = falta <= 8 ? "Desde las 8" : falta <= 32 ? "Mañana" : "Después";
  return (
    <>
      <Titulo
        onVolver={onCerrar}
        derecha={<button className="btn btn-texto chico" onClick={() => compartir(`${que} en Iguazú: ${farmacia.nombre}, ${farmacia.direccion}.${sabida ? ` ${hasta}.` : ""}`, "/?ver=farmacia")}>Compartir</button>}
      >
        {farmacia.nombre}
      </Titulo>
      <div className="datos">
        <p className="cuando">{sabida ? hasta.replace("Atiende", "De turno") : que}</p>
        <p className="lugar">{farmacia.direccion}{barrio && <small>{barrio}</small>}</p>
        {!sabida && <p className="nota">{hasta}.</p>}
      </div>
      <BotonesTurno farmacia={farmacia} />
      <ul className="renglones">
        {otra && <Renglon titulo={`${cuando}: ${otra.nombre}`} detalle={otra.direccion} onClick={() => onSitio(otra.sitio)} />}
        {sabida && <Renglon titulo={`Las 24 horas: ${SIEMPRE_ABIERTA.nombre.replace("Farmacia ", "")}`} detalle={`${SIEMPRE_ABIERTA.direccion}. Abre siempre, según Google Maps`} onClick={() => onSitio(SIEMPRE_ABIERTA.sitio)} />}
        <Renglon titulo="Turnos de la semana" href="/farmacias" />
      </ul>
    </>
  );
}
