// Buzón de sugerencias: lo que los vecinos le escriben a quien administra la página.

import type { NombreIcono } from "./iconos";

export const TEMAS_BUZON = {
  barrio: { nombre: "Un barrio está mal marcado o mal nombrado", icono: "mapa", donde: "¿Qué barrio?", guia: "Cómo se llama de verdad, o por qué calles pasa el límite" },
  falta: { nombre: "Falta un barrio", icono: "mas", donde: "¿Cómo se llama?", guia: "Entre qué calles está, o qué tiene cerca" },
  calle: { nombre: "Una calle falta o tiene otro nombre", icono: "calle", donde: "¿Qué calle?", guia: "Cómo se llama de verdad, o por dónde pasa" },
  lugar: { nombre: "Un lugar falta o está mal", icono: "lugar", donde: "¿Qué lugar?", guia: "Dónde está, o qué hay que corregir" },
  mejora: { nombre: "Una idea para mejorar", icono: "idea", donde: null, guia: "Qué te gustaría que tenga la página" },
  falla: { nombre: "Algo no funciona", icono: "pregunta", donde: null, guia: "Qué tocaste, qué pasó, y si es en teléfono o computadora" },
  otro: { nombre: "Otra cosa", icono: "mensaje", donde: null, guia: "Contanos" },
} satisfies Record<string, { nombre: string; icono: NombreIcono; donde: string | null; guia: string }>;
export type TemaBuzon = keyof typeof TEMAS_BUZON;
export const LISTA_TEMAS_BUZON = Object.keys(TEMAS_BUZON) as [TemaBuzon, ...TemaBuzon[]];

export const LARGO_BUZON = { textoMin: 5, texto: 1000, donde: 120, contacto: 100 };

export interface Sugerencia {
  tema: TemaBuzon;
  texto: string;
  donde?: string;
  /** Lo que estaba mirando en el mapa. */
  mapa?: { barrio: string } | { sitio: string } | { en: string };
  /** Correo o teléfono, si quiere respuesta. */
  contacto?: string;
}
export interface EnBuzon extends Sugerencia {
  id: string;
  creado: number;
}

/** Dirección para ver en el mapa de qué habla. */
export const enMapa = (m: NonNullable<Sugerencia["mapa"]>) =>
  `/?${new URLSearchParams("barrio" in m ? { ver: "barrio", id: m.barrio } : "sitio" in m ? { ver: "sitio", id: m.sitio } : { ver: "lugar", en: m.en })}`;
