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
