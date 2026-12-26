"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { pedir } from "@/lib/cliente";
import { Renglon } from "./Menu";

interface Pedido extends Event {
  prompt(): Promise<void>;
}

// Chrome avisa una sola vez y apenas carga la página, así que se guarda por si la persona llega después a “Más”
let pedido: Pedido | null = null;
const oyentes = new Set<() => void>();
const cambiar = (p: Pedido | null) => {
  pedido = p;
  oyentes.forEach((f) => f());
};

/** Avisa una vez por día que alguien entró. No manda ningún dato de la persona. */
function contarVisita() {
  try {
    const hoy = new Date().toDateString();
    if (localStorage.getItem("iguazu-visita") === hoy) return;
    localStorage.setItem("iguazu-visita", hoy);
    void pedir("cuenta", { que: "visita", instalada: matchMedia("(display-mode: standalone)").matches }).catch(() => {});
  } catch {}
}

/** Va en todas las páginas: cuenta la visita, guarda el permiso para instalar y registra el service worker. */
export function Preparar() {
  useEffect(() => {
    const guardar = (e: Event) => {
      e.preventDefault();
      cambiar(e as Pedido);
    };
    addEventListener("beforeinstallprompt", guardar);
    contarVisita();
    if (process.env.NODE_ENV === "production") void navigator.serviceWorker?.register("/sw.js").catch(() => {});
    return () => removeEventListener("beforeinstallprompt", guardar);
  }, []);
  return null;
}

/** Va como un renglón del menú. Si ya está instalada, no aparece. */
export function Instalar() {
  const p = useSyncExternalStore((f) => (oyentes.add(f), () => oyentes.delete(f)), () => pedido, () => null);
  const [modo, setModo] = useState<"app" | "iphone" | "otro" | null>(null);
  useEffect(() => {
    const t = setTimeout(() =>
      setModo(matchMedia("(display-mode: standalone)").matches ? "app" : /iPhone|iPad/.test(navigator.userAgent) ? "iphone" : "otro"),
    );
    return () => clearTimeout(t);
  }, []);
  if (modo === "app") return null;
  const fila = { icono: "descargar", titulo: "Instalar la app" } as const;
  if (p) return <Renglon {...fila} detalle="Queda con su ícono, como las demás" onClick={() => void p.prompt().then(() => cambiar(null))} />;
  return <Renglon {...fila} detalle={modo === "iphone" ? "En Safari, tocá compartir y elegí “Agregar a inicio”" : "En el menú del navegador (⋮), elegí “Instalar” o “Agregar a pantalla de inicio”"} />;
}
