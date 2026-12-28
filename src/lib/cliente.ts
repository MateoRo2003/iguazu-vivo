"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { DEMO } from "./modo";
import type { Yo } from "./temas";
import { MIN, type Estado } from "./tipos";

/** Pide algo a la API. Si falla, tira un Error con un texto que se puede mostrar. */
export async function pedir<T>(ruta: string, cuerpo?: object): Promise<T> {
  const r = await fetch(`/api/${ruta}`, cuerpo && {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  }).catch(() => {
    throw new Error("No hay conexión. Probá de nuevo.");
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "Algo falló. Probá de nuevo.");
  return d;
}

export const textoError = (e: unknown) => (e instanceof Error ? e.message : "Algo falló. Probá de nuevo.");

/** En el teléfono abre el menú de compartir; en la computadora, WhatsApp. */
export async function compartir(texto: string, ruta = "") {
  const deAfuera = /^https:/.test(ruta);
  // Que nadie tome por cierto un aviso inventado que le llega por WhatsApp
  const prueba = DEMO && !deAfuera ? "DEMOSTRACIÓN, DATOS DE PRUEBA\n" : "";
  const todo = `${prueba}${texto}\n${deAfuera ? ruta : location.origin + ruta}`;
  if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text: todo }).catch(() => {});
  else window.open(`https://wa.me/?text=${encodeURIComponent(todo)}`, "_blank", "noopener");
}

/** Quién soy en el foro. null mientras carga. */
export function useYo(): [Yo | null, () => Promise<void>] {
  const [yo, setYo] = useState<Yo | null>(null);
  const refrescar = useCallback(() => pedir<Yo>("yo").then(setYo, () => {}), []);
  useEffect(() => void refrescar(), [refrescar]);
  return [yo, refrescar];
}

/** Corre `hacer` cada tanto mientras la página está a la vista, y al volver a ella. */
function cadaTanto(hacer: () => void, cada: number) {
  const siVisible = () => void (!document.hidden && hacer());
  const reloj = setInterval(siVisible, cada);
  document.addEventListener("visibilitychange", siVisible);
  return () => {
    clearInterval(reloj);
    document.removeEventListener("visibilitychange", siVisible);
  };
}

/** La hora, al día aunque la página quede abierta. `inicial` es la del servidor, si vino armada de ahí. */
export function useAhora(inicial?: number): number {
  const [ahora, setAhora] = useState(() => inicial ?? Date.now());
  useEffect(() => cadaTanto(() => setAhora(Date.now()), MIN), []);
  return ahora;
}

/** El puente y los avisos, para las pantallas que no son el mapa. Si falla queda lo último, o null. */
export function useEstado(): Estado | null {
  const [estado, setEstado] = useState<Estado | null>(null);
  useEffect(() => {
    const traer = () => void pedir<Estado>("estado").then(setEstado, () => {});
    traer();
    return cadaTanto(traer, MIN);
  }, []);
  return estado;
}

/** Si se cumple una consulta de CSS. En el servidor, no. */
const useConsulta = (consulta: string) => useSyncExternalStore(
  (f) => {
    const m = matchMedia(consulta);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  },
  () => matchMedia(consulta).matches,
  () => false,
);
/** Si entra el diseño de computadora. */
export const useAncho = () => useConsulta("(min-width: 900px)");
/** Teléfono acostado: el mapa y el panel van lado a lado. */
export const useAcostado = () => useConsulta("(max-width: 899px) and (max-height: 480px) and (orientation: landscape)");
