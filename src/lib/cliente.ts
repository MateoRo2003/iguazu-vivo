"use client";

import { useCallback, useEffect, useState } from "react";
import { DEMO } from "./modo";
import type { Yo } from "./temas";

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
