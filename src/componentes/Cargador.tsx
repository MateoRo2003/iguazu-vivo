"use client";

import dynamic from "next/dynamic";

// El mapa y lo guardado en el teléfono solo existen en el navegador
export const Cargador = dynamic(() => import("./Inicio"), {
  ssr: false,
  loading: () => <p className="cargando">Cargando el mapa…</p>,
});
