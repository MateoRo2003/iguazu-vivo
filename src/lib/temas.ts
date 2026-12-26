// Lo que comparten el servidor y las pantallas del foro.

import type { NombreIcono } from "./iconos";

interface DatosTema {
  nombre: string;
  icono: NombreIcono;
  ayuda: string;
  /** Categorías adentro del tema. `listo`: cómo se dice cuando se resolvió. `mensaje`: cómo empieza al compartirla. */
  clases?: Record<string, { nombre: string; varios: string; listo: string; mensaje: string }>;
  /** Qué se pregunta para elegir la categoría y el lugar. */
  pregunta?: string;
  donde?: string;
  /** Se puede dejar un teléfono de contacto. */
  telefono?: boolean;
}

export const TEMAS = {
  mascotas: {
    nombre: "Mascotas",
    icono: "pata",
    ayuda: "Mascotas perdidas y encontradas",
    pregunta: "¿Qué pasó?",
    donde: "¿Dónde fue?",
    clases: {
      perdida: { nombre: "Perdida", varios: "Perdidas", listo: "Ya apareció", mensaje: "Mascota perdida" },
      encontrada: { nombre: "Encontrada", varios: "Encontradas", listo: "Ya volvió a su casa", mensaje: "Mascota encontrada" },
    },
  },
  objetos: {
    nombre: "Objetos perdidos",
    icono: "llave",
    ayuda: "Documentos, llaves, celulares y otras cosas",
    pregunta: "¿Qué pasó?",
    donde: "¿Dónde fue?",
    clases: {
      perdido: { nombre: "Perdido", varios: "Perdidos", listo: "Ya apareció", mensaje: "Objeto perdido" },
      encontrado: { nombre: "Encontrado", varios: "Encontrados", listo: "Ya se devolvió", mensaje: "Objeto encontrado" },
    },
  },
  trabajo: {
    nombre: "Trabajo y oficios",
    icono: "trabajo",
    ayuda: "Puestos, changas, y albañiles, plomeros, electricistas y más",
    pregunta: "¿Qué querés publicar?",
    donde: "¿En qué zona? (si querés)",
    telefono: true,
    clases: {
      ofrezco: { nombre: "Ofrezco trabajo", varios: "Ofrecen trabajo", listo: "Puesto cubierto", mensaje: "Ofrecen trabajo" },
      busco: { nombre: "Busco trabajo", varios: "Buscan trabajo", listo: "Ya consiguió trabajo", mensaje: "Busca trabajo" },
      oficio: { nombre: "Ofrezco mi oficio", varios: "Oficios", listo: "Ya no está disponible", mensaje: "Oficio" },
    },
  },
  puente: { nombre: "Puente y Foz", icono: "puente", ayuda: "Filas, controles y trámites" },
  servicios: { nombre: "Servicios", icono: "enchufe", ayuda: "Luz, agua, internet y recolección" },
  transito: { nombre: "Tránsito y calles", icono: "auto", ayuda: "Cortes, obras y estado de las calles" },
  preguntas: { nombre: "Preguntas", icono: "pregunta", ayuda: "Dudas y trámites de todos los días" },
  avisos: { nombre: "Avisos del barrio", icono: "megafono", ayuda: "Reuniones, actividades y novedades" },
} satisfies Record<string, DatosTema>;
export type Tema = keyof typeof TEMAS;
export const LISTA_TEMAS = Object.keys(TEMAS) as [Tema, ...Tema[]];

export const clasesDe = (t: Tema) => (TEMAS[t] as DatosTema).clases ?? null;
export const datosTema = (t: Tema): DatosTema => TEMAS[t];
export const claseDe = (t: Tema, c: string | null) => (c ? (clasesDe(t)?.[c] ?? null) : null);

export const MAX_FOTOS = 3;
/** Dirección de una foto: 0, 1, 2… o "mini", la primera en chico. */
export const urlFoto = (post: string, n: number | "mini") => `/api/foto/${post}/${n}`;

export const LARGO = { titulo: 90, texto: 1500, comentario: 800, apodoMin: 3, apodoMax: 20 };

/** La cuadra de la que habla una publicación. La calcula el servidor a partir del punto tocado. */
export interface LugarForo {
  nombre: string;
  /** null si la calle no tiene nombre cargado. */
  calle: string | null;
  /** Id del barrio. */
  barrio: string | null;
  /** El medio de la cuadra, no el punto exacto que tocaron. */
  lat: number;
  lng: number;
}

export interface Publicacion {
  id: string;
  tema: Tema;
  /** Una de las clases del tema, si tiene. */
  clase: string | null;
  titulo: string;
  texto: string;
  autor: string;
  creado: number;
  comentarios: number;
  lugar: LugarForo | null;
  /** Medidas de cada foto, para reservar el lugar mientras carga. */
  fotos: { ancho: number; alto: number }[];
  /** La mascota ya apareció, el puesto ya se cubrió. */
  resuelto: boolean;
  /** Dejó un teléfono. El número solo se manda a quien entró con su cuenta. */
  contacto: boolean;
}
/** Lo justo para mostrarla en el mapa. */
export type EnMapa = Pick<Publicacion, "id" | "tema" | "clase" | "titulo" | "creado" | "comentarios"> & { lugar: LugarForo };
export interface Comentario {
  id: string;
  texto: string;
  autor: string;
  creado: number;
}
export interface Hilo {
  post: Publicacion;
  comentarios: Comentario[];
  telefono: string | null;
}
/** El texto para mandar por WhatsApp. El link va aparte. */
export function textoPublicacion({ tema, clase, titulo, lugar, resuelto }: Pick<Publicacion, "tema" | "clase" | "titulo" | "lugar" | "resuelto">): string {
  const c = claseDe(tema, clase);
  const donde = lugar ? `\nDónde: ${lugar.nombre}` : "";
  if (!c) return `${titulo}${donde}`;
  if (resuelto) return `${c.listo}: ${titulo}`;
  return `${c.mensaje} en Puerto Iguazú: ${titulo}${donde}\n${tema === "trabajo" ? "Mirá los datos acá:" : "¿Sabés algo? Contalo acá:"}`;
}
/** Referencia a algo del foro: "p:<post>" o "c:<post>:<comentario>". */
export type Ref = string;
export const refPost = (id: string): Ref => `p:${id}`;
export const refComentario = (post: string, id: string): Ref => `c:${post}:${id}`;

export interface Yo {
  entro: boolean;
  admin: boolean;
  apodo: string | null;
  bloqueado: boolean;
  /** Referencias a lo que escribió esta persona, para poder borrarlo. */
  mios: Ref[];
  enRevision: Ref[];
  /** Cantidad por moderar. Solo para administradores. */
  cola: number;
  /** Sugerencias sin leer. Solo para administradores. */
  buzon?: number;
}
export interface EnCola {
  ref: Ref;
  motivo: "revision" | "oculto";
  titulo: string | null;
  texto: string;
  autor: string;
  creado: number;
  denuncias: number;
  lugar: string | null;
  telefono: string | null;
  /** Cuántas fotos tiene. */
  fotos: number;
}
