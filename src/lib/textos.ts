import type { Estado, EstadoSentido, Sentido } from "./tipos";
import { HORA, MIN } from "./tipos";

export const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export const plural = (n: number, uno: string, muchos = `${uno}s`) => `${n} ${n === 1 ? uno : muchos}`;

/** "5 min", "2 h", "3 días". Nunca negativo, por si el reloj del teléfono está corrido. */
export function duracion(ms: number): string {
  const m = Math.max(0, Math.round(ms / MIN));
  if (m < 1) return "menos de 1 min";
  if (m < 90 && m !== 60) return `${m} min`;
  const h = Math.round(ms / HORA);
  return h < 48 ? `${h} h` : `${Math.round(h / 24)} días`;
}

/** "350 m", "1,3 km": redondeado, porque nadie lo mide con regla. */
export const largo = (m: number) => (m < 975 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1).replace(".", ",").replace(",0", "")} km`);

/** Número grande del cartel. "+25" quiere decir que hay gente que ya espera eso y todavía no cruzó. */
export function tiempo(e: EstadoSentido, ahora: number): string | null {
  if (e.minutos !== null) return `~${e.minutos}`;
  if (e.enFila >= 2 && e.esperaDesde !== null) {
    const m = Math.round((ahora - e.esperaDesde) / MIN);
    if (m >= 5) return `+${m}`;
  }
  return null;
}

export function textoCompartir({ puente }: Estado, ahora: number): string {
  const ida = tiempo(puente.ida, ahora);
  const vuelta = tiempo(puente.vuelta, ahora);
  const duda = (s: Sentido) => (puente[s].confirmado ? "" : " (sin confirmar)");
  if (ida && vuelta) return `Puente Iguazú–Foz ahora\nPara cruzar a Foz: ${ida} min${duda("ida")}\nPara volver a Argentina: ${vuelta} min${duda("vuelta")}`;
  if (ida) return `Ahora hay ${ida} min para cruzar a Foz${duda("ida")}`;
  if (vuelta) return `Ahora hay ${vuelta} min para volver de Foz${duda("vuelta")}`;
  return "¿Hay fila en el puente a Foz? Mirá y avisá acá:";
}
