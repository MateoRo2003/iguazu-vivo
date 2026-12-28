// Lo de las noticias que usan la página y el servidor. Traerlas y guardarlas está en noticias.ts.

import type { NombreIcono } from "./iconos";
import { duracion } from "./textos";
import { DIA, HORA } from "./tipos";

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

/** Los días se cuentan en hora argentina, que no cambia en el año. */
const enDias = (t: number) => Math.floor((t - 3 * HORA) / DIA);

/** "hace 34 min", "ayer", "hace 3 días", "2 de diciembre": como lo diría cualquiera. */
export function cuandoSalio(fecha: number, ahora: number): string {
  const dias = enDias(ahora) - enDias(fecha);
  // A la una de la mañana, lo de las once de la noche es de hace un rato y no de ayer
  if (dias < 1 || ahora - fecha < 6 * HORA) return `hace ${duracion(ahora - fecha)}`;
  if (dias === 1) return "ayer";
  if (dias < 7) return `hace ${dias} días`;
  return new Date(fecha).toLocaleDateString("es-AR", { day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" });
}

const SUELTA = /^[¿¡“"(]*(?:[aeouy]|\d+)$/i;
const RAYA = /^[-–—|]$/;
/** Que un renglón no termine en "a", en "y" ni en un número, no empiece con una raya, y que el último no sea una palabrita sola. */
export const sinCortes = (titulo: string) =>
  titulo.split(" ").reduce((todo, palabra, i, todas) => {
    const antes = todas[i - 1];
    const juntas = SUELTA.test(antes) || RAYA.test(palabra) || (i === todas.length - 1 && antes.length + palabra.length < 15);
    return todo + (juntas ? "\u00a0" : " ") + palabra;
  });

/** Un titular todo en mayúsculas grita: se muestra más chico. No se reescribe, porque es del medio. */
export function grita(titulo: string): boolean {
  const letras = titulo.replace(/[^\p{L}]/gu, "");
  return letras.length > 12 && letras === letras.toUpperCase();
}

/** WordPress suele poner el tamaño en el nombre ("…-768x501.png"): así se le guarda el lugar justo antes de que llegue. */
export function formaEnNombre(foto: string): number | null {
  const m = foto.match(/-(\d{2,4})x(\d{2,4})(?:-\d+)?\.\w+$/);
  return m && Number(m[1]) / Number(m[2]);
}

/**
 * La misma foto en chico, para la lista: pesa cinco veces menos. WordPress guarda una de hasta 300 px al lado de las otras.
 * Solo si el nombre termina con el tamaño, que es la señal de que el medio las tiene. Puede no estar: hay que tener a mano la grande.
 */
export function miniatura(foto: string): { url: string; ancho: number; anchoGrande: number } | null {
  const [, base, a, b, tipo] = foto.match(/^(.+)-(\d{2,4})x(\d{2,4})(\.\w+)$/) ?? [];
  const achica = 300 / Math.max(Number(a), Number(b));
  if (!(achica < 1)) return null;
  const ancho = Math.round(Number(a) * achica);
  return { url: `${base}-${ancho}x${Math.round(Number(b) * achica)}${tipo}`, ancho, anchoGrande: Number(a) };
}
