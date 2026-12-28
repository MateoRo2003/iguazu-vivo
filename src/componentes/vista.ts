import { useSearchParams } from "next/navigation";
import { useCallback, useEffect } from "react";
import { HORA, LISTA_TIPOS, type Fila } from "@/lib/tipos";

/** Las que en el teléfono tapan el mapa: una lista o algo para elegir. En las demás se ve arriba. */
const SIN_MAPA = new Set(["avisos", "reportar", "buscar", "filtros", "capas", "barrios"]);

/** Cuántos pasos del historial son nuestros y se pueden desandar. */
let pasos = 0;
/** De una vista a otra se reemplaza: volver lleva al mapa. Con `apilar`, vuelve a donde estaba. */
export function abrirVista(v: Record<string, string>, apilar = !new URLSearchParams(location.search).has("ver")) {
  const url = `/?${new URLSearchParams(v)}`;
  if (!apilar) return history.replaceState(null, "", url);
  pasos++;
  history.pushState(null, "", url);
}

/**
 * Lo que se está mirando vive en la dirección (?ver=…): así funciona el botón de volver del teléfono
 * y se puede compartir un aviso.
 */
export function useVista() {
  const q = useSearchParams();
  const cerrar = useCallback(() => {
    if (pasos) history.back();
    else history.replaceState(null, "", "/");
  }, []);
  useEffect(() => {
    pasos = 0;
    const alVolver = () => void (pasos = Math.max(0, pasos - 1));
    addEventListener("popstate", alVolver);
    return () => removeEventListener("popstate", alVolver);
  }, []);
  const tipo = LISTA_TIPOS.find((t) => t === q.get("tipo")) ?? null;
  const pedida = q.get("ver");
  const ver = pedida === "marcar" && !tipo ? "reportar" : pedida;
  return { ver, tipo, id: q.get("id"), en: q.get("en"), que: q.get("que"), sinMapa: ver !== null && SIN_MAPA.has(ver), ir: abrirVista, cerrar };
}

/** Lo que este teléfono recuerda: su lugar en la fila, sus avisos y sus votos. */
export interface Propio {
  fila: Fila | null;
  reportes: string[];
  votos: Record<string, "si" | "no">;
  /** Ya cerró la pista de la primera vez. */
  vioGuia: boolean;
}

export function leerPropio(): Propio {
  const vacio: Propio = { fila: null, reportes: [], votos: {}, vioGuia: false };
  try {
    const p = { ...vacio, ...JSON.parse(localStorage.getItem("iguazu-en-vivo") ?? "{}") } as Propio;
    return p.fila && Date.now() - p.fila.entro > 4 * HORA ? { ...p, fila: null } : p;
  } catch {
    return vacio;
  }
}
