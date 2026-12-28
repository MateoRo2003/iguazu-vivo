"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { pedir, useAhora } from "@/lib/cliente";
import { comoLlegar, lugarPorId } from "@/lib/lugares";
import { deTurno, FARMACIAS, hastaCuando, llamarA, SIEMPRE_ABIERTA, type Farmacia, type Meses } from "@/lib/turnos";
import { HORA } from "@/lib/tipos";

// Es lo que más se pregunta. El cronograma queda guardado en el teléfono: aparece al instante y también sin conexión
const GUARDADO = "iguazu-turnos";
/** undefined: todavía no miramos lo guardado. */
let turnos: Meses | "falla" | null | undefined;
let pedido = 0;
const atentos = new Set<() => void>();

function actual(): Meses | "falla" | null {
  if (turnos === undefined)
    try {
      turnos = JSON.parse(localStorage.getItem(GUARDADO) ?? "null") as Meses | null;
    } catch {
      turnos = null;
    }
  return turnos;
}

/** Lo usan varias partes de la misma pantalla: se pide una sola vez. */
async function traer() {
  if (Date.now() - pedido < HORA) return;
  pedido = Date.now();
  try {
    const { meses } = await pedir<{ meses: Meses }>("turnos");
    turnos = meses;
    try {
      localStorage.setItem(GUARDADO, JSON.stringify(meses));
    } catch {}
  } catch {
    pedido = 0;
    turnos = actual() ?? "falla";
  }
  atentos.forEach((avisar) => avisar());
}

const CUANDO: [() => EventTarget, string][] = [[() => window, "online"], [() => document, "visibilitychange"]];
function atender(avisar: () => void) {
  atentos.add(avisar);
  // También al volver a la app, que puede haber quedado abierta desde ayer
  for (const [donde, que] of CUANDO) donde().addEventListener(que, traer);
  void traer();
  return () => {
    atentos.delete(avisar);
    if (!atentos.size) for (const [donde, que] of CUANDO) donde().removeEventListener(que, traer);
  };
}

/** null mientras carga. "falla" si no hay conexión ni nada guardado. */
export const useTurnos = () => useSyncExternalStore(atender, actual, () => null);

export interface Turno {
  farmacia: Farmacia;
  /** Lo que va arriba del nombre. */
  que: string;
  hasta: string;
  /** Lo mismo, para donde entra poco. */
  corto: string;
  /** Falso si ese día no está cargado y se muestra la que abre siempre. */
  sabida: boolean;
}

/** La que atiende ahora. Si no se sabe, la que abre siempre: a alguien hay que mandar a una abierta. */
export function turnoDe(meses: Meses | "falla", ahora: number): Turno {
  const hoy = meses === "falla" ? null : deTurno(meses, ahora).hoy;
  return hoy
    ? { farmacia: FARMACIAS[hoy.farmacia], que: "Farmacia de turno", hasta: `Atiende ${hastaCuando(hoy, ahora)}`, corto: hoy.hasta - ahora > 8 * HORA ? "hasta mañana a las 8" : "hasta las 8", sabida: true }
    : { farmacia: SIEMPRE_ABIERTA, que: "Farmacia abierta las 24 horas", hasta: meses === "falla" ? "No pudimos ver cuál está de turno. Revisá la conexión" : "Todavía no sabemos cuál está de turno hoy", corto: "", sabida: false };
}

/** Llamar y cómo llegar. Si no publica un teléfono, cómo llegar pasa a ser lo principal. */
export function BotonesTurno({ farmacia, chico }: { farmacia: Farmacia; chico?: boolean }) {
  const { tel, sitio } = farmacia;
  const clase = `btn ${chico ? "chico" : ""}`;
  return (
    <div className="botones" data-asoma>
      {tel && <a className={`${clase} btn-principal`} href={llamarA(tel)}>Llamar</a>}
      <a className={`${clase} ${tel ? "btn-borde" : "btn-principal"}`} href={comoLlegar(lugarPorId(sitio)!)} target="_blank" rel="noopener noreferrer">Cómo llegar</a>
    </div>
  );
}

/** El dato completo, para la computadora: en el panel del mapa y al costado de las otras páginas. */
export function BloqueTurno() {
  const meses = useTurnos();
  const ahora = useAhora();
  if (!meses)
    return (
      <section className="turno" aria-busy="true" style={{ gap: 10 }}>
        <h2 className="cuando">Farmacia de turno</h2>
        <i className="hueso" style={{ width: "60%", height: "1.4em" }} /><i className="hueso" style={{ width: "80%" }} /><i className="hueso" style={{ width: "45%" }} />
      </section>
    );
  const { farmacia, que, hasta } = turnoDe(meses, ahora);
  return (
    <section className="turno">
      <h2 className="cuando">{que}</h2>
      <p className="nombre"><Link href="/?ver=farmacia">{farmacia.nombre}</Link></p>
      <p>{farmacia.direccion}</p>
      <p className="nota">{hasta}. <Link href="/farmacias">Próximos turnos</Link></p>
      <BotonesTurno farmacia={farmacia} chico />
    </section>
  );
}
