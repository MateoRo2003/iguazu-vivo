// El recorrido de la fila del puente, contado desde el control argentino hacia atrás.
// Ida: por la ruta 12. Vuelta: por el puente y la avenida Mercosul. Trazado de OpenStreetMap.

import ruta from "@/datos/ruta-puente.json";
import { acercar, distancia, type Punto } from "./geo";
import type { Sentido } from "./tipos";

const puntos = (r: number[][]): Punto[] => r.map(([lat, lng]) => ({ lat, lng }));
const RUTA: Record<Sentido, Punto[]> = { ida: puntos(ruta.ida), vuelta: puntos(ruta.vuelta) };
const largoDe = (r: Punto[]) => Math.floor(r.slice(1).reduce((s, p, i) => s + distancia(r[i], p), 0));
/** Hasta dónde se puede dibujar cada fila, en metros. */
export const LARGO: Record<Sentido, number> = { ida: largoDe(RUTA.ida), vuelta: largoDe(RUTA.vuelta) };

/** Más lejos que esto de la ruta, no está en la fila. */
const CERCA = 100;

/** A cuántos metros del control está alguien, siguiendo la ruta. Null si no está sobre ella. */
export function metrosDe(sentido: Sentido, p: Punto): number | null {
  const r = RUTA[sentido];
  let mejor = { lejos: CERCA, metros: -1 };
  let andado = 0;
  for (let i = 1; i < r.length; i++) {
    const { punto, metros } = acercar(p, r[i - 1], r[i]);
    if (metros < mejor.lejos) mejor = { lejos: metros, metros: andado + distancia(r[i - 1], punto) };
    andado += distancia(r[i - 1], r[i]);
  }
  return mejor.metros < 0 ? null : Math.round(Math.min(mejor.metros, LARGO[sentido]));
}

/** La parte de la ruta que ocupa la fila, del control hasta donde termina. */
export function tramo(sentido: Sentido, metros: number): [number, number][] {
  const r = RUTA[sentido];
  const linea: [number, number][] = [[r[0].lat, r[0].lng]];
  let falta = metros;
  for (let i = 1; i < r.length && falta > 0; i++) {
    const d = distancia(r[i - 1], r[i]);
    const t = d > falta ? falta / d : 1;
    linea.push([r[i - 1].lat + t * (r[i].lat - r[i - 1].lat), r[i - 1].lng + t * (r[i].lng - r[i - 1].lng)]);
    falta -= d;
  }
  return linea;
}
