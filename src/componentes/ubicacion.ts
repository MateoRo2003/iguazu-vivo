import { useCallback, useEffect, useRef, useState } from "react";
import type { Punto } from "@/lib/geo";

/** Dónde está el teléfono. Queda acá: no se manda ni se guarda. */
export interface Posicion extends Punto {
  /** Metros de error que informa el teléfono. */
  precision: number;
}

export type Falla = "bloqueada" | "sin-senal";

interface Pedido {
  listo(p: Posicion): void;
  fallo(f: Falla): void;
}

/** Sigue la posición mientras la página está abierta. Sola arranca nada más que si ya se había dado permiso. */
export function useUbicacion() {
  const [yo, setYo] = useState<Posicion | null>(null);
  const ultima = useRef<Posicion | null>(null);
  const vigia = useRef<number | null>(null);
  const pedido = useRef<Pedido | null>(null);

  const parar = useCallback(() => {
    if (vigia.current !== null) navigator.geolocation.clearWatch(vigia.current);
    vigia.current = null;
    ultima.current = null;
  }, []);

  const arrancar = useCallback(() => {
    if (vigia.current !== null) return;
    vigia.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        ultima.current = { lat: coords.latitude, lng: coords.longitude, precision: coords.accuracy };
        setYo(ultima.current);
        pedido.current?.listo(ultima.current);
        pedido.current = null;
      },
      (e) => {
        // Si ya teníamos una posición y se cortó un rato la señal, queda la última
        if (e.code !== e.PERMISSION_DENIED && ultima.current) return;
        parar();
        setYo(null);
        pedido.current?.fallo(e.code === e.PERMISSION_DENIED ? "bloqueada" : "sin-senal");
        pedido.current = null;
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 5_000 },
    );
  }, [parar]);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.permissions?.query({ name: "geolocation" }).then((p) => p.state === "granted" && arrancar(), () => {});
    return parar;
  }, [arrancar, parar]);

  const pedir = useCallback((p: Pedido) => {
    if (!navigator.geolocation) return p.fallo("sin-senal");
    if (ultima.current) return p.listo(ultima.current);
    pedido.current = p;
    arrancar();
  }, [arrancar]);

  return { yo, pedir };
}
