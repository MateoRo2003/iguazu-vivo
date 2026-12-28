// A quién le corresponde cada problema. Contactos tomados de las páginas oficiales el 24/12/2026.
// Los correos están en reclamos.ts, por área.

import type { TipoReporte } from "./tipos";

interface Entidad {
  nombre: string;
  /** Con artículo, para armar frases: "a la Municipalidad". */
  a: string;
  tipos: TipoReporte[];
  /** Solo si atienden por WhatsApp. */
  whatsapp?: string;
  telefono?: { ver: string; marcar: string };
  web: { texto: string; url: string };
}

export const ENTIDADES = {
  energia: {
    nombre: "Energía de Misiones",
    a: "a Energía de Misiones",
    tipos: ["luz"],
    whatsapp: "5493764242514",
    telefono: { ver: "0800 888 3672", marcar: "08008883672" },
    web: { texto: "Formulario de Energía de Misiones", url: "https://clientes.energiademisiones.com.ar/clientes/reclamos/asistencia-tecnica/generar-reclamo" },
  },
  imas: {
    nombre: "IMAS",
    a: "al IMAS",
    tipos: ["agua"],
    web: { texto: "Formulario del IMAS", url: "https://imas.misiones.gob.ar/reclamos/" },
  },
  municipalidad: {
    nombre: "Municipalidad",
    a: "a la Municipalidad",
    tipos: ["semaforo", "inundacion", "arbol", "bache", "alumbrado", "basura"],
    web: { texto: "Contacto de la Municipalidad", url: "https://www.iguazu.gob.ar/contacto/" },
  },
} satisfies Record<string, Entidad>;

export type IdEntidad = keyof typeof ENTIDADES;
export const LISTA_ENTIDADES = Object.keys(ENTIDADES) as IdEntidad[];
export const entidad = (id: IdEntidad): Entidad => ENTIDADES[id];

/** Accidentes, tránsito lento, controles y calles cortadas no van a ninguna: son datos para quien maneja. */
export const entidadDe = (t: TipoReporte) => LISTA_ENTIDADES.find((id) => entidad(id).tipos.includes(t)) ?? null;
