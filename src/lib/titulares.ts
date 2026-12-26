// Lo de las noticias que usan la página y el servidor. Traerlas y guardarlas está en noticias.ts.

import type { NombreIcono } from "./iconos";

export const MEDIOS = {
  voz: { nombre: "La Voz de Cataratas", sitio: "https://lavozdecataratas.com/" },
  actualizate: { nombre: "Actualizate Iguazú", sitio: "https://actualizateiguazu.com/v3/" },
  cvi: { nombre: "CVI Noticias", sitio: "https://cvinoticias.com/v3/" },
  ahora: { nombre: "Iguazú Ahora", sitio: "https://iguazuahora.com/" },
  muni: { nombre: "Municipalidad", sitio: "https://www.iguazu.gob.ar/" },
} as const;
export type Medio = keyof typeof MEDIOS;
export const LISTA_MEDIOS = Object.keys(MEDIOS) as Medio[];

export const TEMAS_NOTICIA = {
  clima: { nombre: "Clima", icono: "tormenta" },
  servicios: { nombre: "Servicios", icono: "enchufe" },
  frontera: { nombre: "Frontera", icono: "puente" },
  deportes: { nombre: "Deportes", icono: "trofeo" },
  salud: { nombre: "Salud", icono: "salud" },
  educacion: { nombre: "Educación", icono: "escuela" },
  cultura: { nombre: "Cultura", icono: "musica" },
  turismo: { nombre: "Turismo", icono: "mirador" },
  ciudad: { nombre: "Ciudad", icono: "oficina" },
} as const satisfies Record<string, { nombre: string; icono: NombreIcono }>;
export type TemaNoticia = keyof typeof TEMAS_NOTICIA;

/** Una nota tal como la contó un medio. El texto no se copia; la foto y el video se cargan desde su página o su canal. */
export interface Version {
  id: string;
  medio: Medio;
  titulo: string;
  link: string;
  fecha: number;
  foto?: string;
  /** De YouTube. */
  video?: { id: string; vertical: boolean };
}

/** Una noticia, con todas las versiones que encontramos. La primera es la de quien publicó antes. */
export interface Noticia {
  tema: TemaNoticia;
  versiones: Version[];
}

export interface Escondida {
  id: string;
  titulo: string;
  medio: Medio;
  cuando: number;
}

/** Un video cada `cada` notas, para que no queden todos al final: se publican menos seguido. */
export function intercalar(notas: Noticia[], videos: Noticia[], cada = 2): Noticia[] {
  const v = [...videos];
  const salida = notas.flatMap((n, i) => ((i + 1) % cada === 0 && v.length ? [n, v.shift()!] : [n]));
  return [...salida, ...v];
}

/** Las de un medio, con su versión adelante. Sin medio, todas como vienen. */
export function porMedio(lista: Noticia[], medio: Medio | null): Noticia[] {
  if (!medio) return lista;
  return lista.flatMap((n) => {
    const suya = n.versiones.find((v) => v.medio === medio);
    return suya ? [{ ...n, versiones: [suya, ...n.versiones.filter((v) => v !== suya)] }] : [];
  }).sort((a, b) => b.versiones[0].fecha - a.versiones[0].fecha);
}
