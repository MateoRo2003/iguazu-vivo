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

// Contra las filas inventadas: el teléfono revisa que la persona esté donde dice. No manda la ubicación.

/** Pasados unos metros del control: el GPS no es exacto. */
const MARGEN = 150;
/** Más lejos ya pasó un rato desde que cruzó, y el tiempo saldría mal. */
const LEJOS = 3500;
/** Al sur de esto ya está del lado argentino del río. */
const RIO = -25.589;

/** Por qué no puede sumarse a la fila desde ahí. Null si puede. */
export const noPuedeEntrar = (s: Sentido, p: Punto): string | null =>
  metrosDe(s, p) === null ? "No parece que estés en la ruta al puente. Tocalo cuando frenes en la fila." : null;

/** Por qué no se le puede contar el cruce desde ahí. Null si puede. */
export function noPuedeCruzar(s: Sentido, p: Punto): string | null {
  const control = RUTA[s][0];
  if (distancia(control, p) > LEJOS) return "Ya estás lejos del puente y el tiempo saldría mal. Tocá “Me salí”.";
  const atras = (metrosDe(s, p) ?? 0) > MARGEN;
  const delOtroLado = s === "ida" ? p.lat >= control.lat - MARGEN / 111_000 : p.lat <= RIO;
  return atras || !delOtroLado ? "Todavía no pasaste la Aduana. Tocá “Ya crucé” cuando la pases." : null;
}
