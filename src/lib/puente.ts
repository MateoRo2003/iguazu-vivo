// Cálculo del tiempo de cruce. Sin base de datos: recibe los datos y devuelve el resumen.

import { HORA, MIN, type EstadoSentido, type Fila, type Sentido } from "./tipos";

export const VENTANA = 30 * MIN;
/** Una fila sin "crucé" se descarta a las 4 horas. */
export const MAX_FILA = 4 * HORA;
/** Menos de esto es un toque por error, no un cruce. */
export const MIN_CRUCE = MIN;

export interface Cruce {
  sentido: Sentido;
  entro: number;
  cruzo: number;
}

export function mediana(valores: number[]): number | null {
  if (!valores.length) return null;
  const v = [...valores].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

const aMinutos = (ms: number) => Math.max(1, Math.round(ms / MIN));

/** `cruces` viene del más nuevo al más viejo. */
export function resumir(sentido: Sentido, cruces: Cruce[], filas: Fila[], ahora: number): EstadoSentido {
  const propios = cruces.filter((c) => c.sentido === sentido);
  const recientes = propios.filter((c) => ahora - c.cruzo <= VENTANA);
  const m = mediana(recientes.map((c) => c.cruzo - c.entro));
  const ultimo = propios[0];

  // Quien entró antes que alguien que ya cruzó se olvidó de avisar: no cuenta como que sigue esperando.
  const corte = Math.max(0, ...recientes.map((c) => c.entro));
  const esperando = filas
    .filter((f) => f.sentido === sentido && ahora - f.entro < MAX_FILA && f.entro > corte)
    .map((f) => f.entro);

  return {
    minutos: m === null ? null : aMinutos(m),
    cruces: recientes.length,
    ultimo: ultimo ? { cuando: ultimo.cruzo, tardo: aMinutos(ultimo.cruzo - ultimo.entro) } : null,
    enFila: esperando.length,
    esperaDesde: esperando.length ? Math.min(...esperando) : null,
  };
}

// De la ruta 12, antes de la Aduana, a la entrada de Foz, después del control brasileño
const LADO_ARG = "-25.60597,-54.56381";
const LADO_BRA = "-25.57476,-54.55169";
// La avenida Mercosul es de doble mano separada: saliendo del otro carril, Google hace dar una vuelta de más
const VUELTA_BRA = "-25.57669,-54.55413";

/**
 * Google Maps con el tránsito de este momento para cruzar. Es un enlace a propósito: sus condiciones no dejan
 * mostrar esos minutos en una página con otro mapa, ni guardarlos.
 */
export function transito(sentido: Sentido): string {
  const [origin, destination] = sentido === "ida" ? [LADO_ARG, LADO_BRA] : [VUELTA_BRA, LADO_ARG];
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", origin, destination, travelmode: "driving" })}`;
}

/** Con menos cruces que esto, el tiempo de una franja no dice nada. */
export const MIN_FRANJA = 3;
const FRANJA = 3;

/** Lo que se tardó en un período, y según la hora en que entraron a la fila. */
export function historial(sentido: Sentido, cruces: Cruce[], horaDe: (t: number) => number) {
  const suyos = cruces.filter((c) => c.sentido === sentido);
  const tardo = (cs: Cruce[]) => {
    const m = mediana(cs.map((c) => c.cruzo - c.entro));
    return m === null ? null : aMinutos(m);
  };
  const franjas = Array.from({ length: 24 / FRANJA }, (_, i) => {
    const cs = suyos.filter((c) => Math.floor(horaDe(c.entro) / FRANJA) === i);
    return { desde: i * FRANJA, hasta: (i + 1) * FRANJA, cruces: cs.length, minutos: cs.length < MIN_FRANJA ? null : tardo(cs) };
  });
  return { cruces: suyos.length, minutos: tardo(suyos), franjas };
}
