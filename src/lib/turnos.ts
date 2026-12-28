// Farmacias de turno. El cronograma lo publica cada mes Farmacia Giofarma y el orden puede cambiar de un mes a otro:
// si un día no está cargado no se muestra nada, porque mandar a alguien a una farmacia cerrada es peor que no saber.

import { DIA, HORA } from "./tipos";

export interface Farmacia {
  nombre: string;
  direccion: string;
  /** Sin el 0. Falta en las que no publican uno. */
  tel?: string;
  /** Su id en lugares-iguazu.json. */
  sitio: string;
}

/** Las que hacen turnos, en el orden en que rotan. Direcciones del cronograma; teléfonos de Google Maps, vistos el 26/12/2026. */
export const FARMACIAS = {
  farmas: { nombre: "Farmas", direccion: "Av. Islas Malvinas 256", sitio: "f-farmas" },
  yvoty: { nombre: "Yvoty", direccion: "Laurel 443", tel: "3757 31-9610", sitio: "f-yvoty" },
  ecosalud: { nombre: "Ecosalud", direccion: "Av. Rosario Vera Peñaloza 1129", sitio: "f-ecosalud" },
  "santa-catalina": { nombre: "Santa Catalina", direccion: "Santa María del Iguazú 546", tel: "3757 57-4194", sitio: "f-santa-catalina" },
  "macro-1": { nombre: "Macrofarma I", direccion: "Terminal de Ómnibus, local 4", tel: "3757 31-3073", sitio: "n3954349004" },
  "giofarma-2": { nombre: "Giofarma II", direccion: "N. Kirchner y Dr. Schmidt", tel: "3757 36-3911", sitio: "n7346711812" },
  "macro-2": { nombre: "Macrofarma II", direccion: "Av. Victoria Aguirre y Bogado", tel: "3757 42-1334", sitio: "n3953624855" },
  "giofarma-1": { nombre: "Giofarma I", direccion: "Av. República Argentina 757", tel: "3757 36-3911", sitio: "n7346748222" },
  rys: { nombre: "RYS", direccion: "Av. República Argentina 189", tel: "3757 42-0164", sitio: "n5375634222" },
  "macro-3": { nombre: "Macrofarma III", direccion: "Av. República Argentina 271", tel: "3757 31-3093", sitio: "n7304074731" },
  loarifarma: { nombre: "Loarifarma", direccion: "Av. Rosario Vera Peñaloza y H. Cámpora, local 2", tel: "3757 44-3385", sitio: "f-loarifarma" },
  "del-monte": { nombre: "Del Monte", direccion: "Av. Tres Fronteras 467", tel: "3757 52-7202", sitio: "f-del-monte" },
} satisfies Record<string, Farmacia>;
export type FarmaciaId = keyof typeof FARMACIAS;
export const LISTA_FARMACIAS = Object.keys(FARMACIAS) as [FarmaciaId, ...FarmaciaId[]];

/** No entra en los turnos: según Google Maps abre siempre (visto el 26/12/2026). */
export const SIEMPRE_ABIERTA: Farmacia = { nombre: "Farmacia Cataratas del Iguazú", direccion: "Av. Victoria Aguirre 558", tel: "3757 42-0218", sitio: "n2455701281" };

export const FUENTE_TURNOS = "https://www.instagram.com/giofarmadelivery/";
export const llamarA = (tel: string) => `tel:0${tel.replace(/\D/g, "")}`;
export const farmaciaEn = (sitio: string): Farmacia | null =>
  [...Object.values<Farmacia>(FARMACIAS), SIEMPRE_ABIERTA].find((f) => f.sitio === sitio) ?? null;

/** La farmacia de cada día del mes, desde el 1. null: no se sabe. */
export type Mes = (FarmaciaId | null)[];
/** Por mes: "2026-12". */
export type Meses = Record<string, Mes>;

/** Los días se cuentan en hora argentina, que no cambia en el año. */
const enDia = (t: number) => new Date(t - 3 * HORA).toISOString().slice(0, 10);
export const mesDe = (t: number) => enDia(t).slice(0, 7);
export function diasDe(mes: string): number {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
}
export function mesSiguiente(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 7);
}

/** Llena los días vacíos siguiendo el orden en que rotan, a partir de los que ya están. */
export function completar(dias: Mes, largo: number): Mes {
  const r: Mes = [];
  for (let i = 0; i < largo; i++) {
    const ayer = r[i - 1];
    r.push(dias[i] ?? (ayer ? LISTA_FARMACIAS[(LISTA_FARMACIAS.indexOf(ayer) + 1) % LISTA_FARMACIAS.length] : null));
  }
  return r;
}

/** Los meses que vienen en el código. Lo que se carga desde el panel los reemplaza. */
export const DE_BASE: Meses = {
  // El cronograma publicado el 3/12/2026 llega hasta el 3 de enero
  "2026-12": completar(["farmas"], 31),
  "2027-01": ["giofarma-1", "rys", "macro-3"],
};

export interface Turno {
  /** "2026-12-26" */
  dia: string;
  farmacia: FarmaciaId;
  /** De las 8 de ese día a las 8 del siguiente. */
  desde: number;
  hasta: number;
}

/** El turno que corre y los que siguen, hasta donde esté cargado. Los días que faltan se saltean. */
export function turnosDesde(meses: Meses, ahora: number, dias = 45): Turno[] {
  const primero = Date.parse(`${enDia(ahora - 8 * HORA)}T08:00:00-03:00`);
  return Array.from({ length: dias }, (_, i) => primero + i * DIA).flatMap((desde) => {
    const dia = enDia(desde);
    const farmacia = meses[dia.slice(0, 7)]?.[Number(dia.slice(8)) - 1];
    // Lo guardado en el teléfono puede nombrar una que ya no está en la lista
    return farmacia && FARMACIAS[farmacia] ? [{ dia, farmacia, desde, hasta: desde + DIA }] : [];
  });
}

/** La que atiende ahora, si se sabe, y las que siguen. */
export function deTurno(meses: Meses, ahora: number): { hoy: Turno | null; siguen: Turno[] } {
  const turnos = turnosDesde(meses, ahora);
  const hoy = turnos[0]?.desde <= ahora ? turnos[0] : null;
  return { hoy, siguen: hoy ? turnos.slice(1) : turnos };
}

/** "dom 27" */
export const diaCorto = (dia: string) => new Date(`${dia}T12:00:00Z`).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", timeZone: "UTC" });
export const nombreMes = (mes: string) => new Date(`${mes}-01T12:00:00Z`).toLocaleDateString("es-AR", { month: "long", timeZone: "UTC" });
/** Hasta cuándo atiende la que está de turno. */
export const hastaCuando = (t: Turno, ahora: number) => (enDia(ahora) === t.dia ? "hasta mañana a las 8" : "hasta hoy a las 8 de la mañana");
