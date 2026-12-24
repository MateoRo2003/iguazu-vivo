// Qué se muestra en el mapa y en la lista.

import { barrioPorId } from "./barrios";
import type { Aviso } from "./reportes";
import { TEMAS, type EnMapa } from "./temas";
import { TIPOS, type TipoReporte } from "./tipos";

/** Un tipo de problema, o las publicaciones del foro. Mascotas y objetos van aparte. */
export type CapaForo = "mascotas" | "objetos" | "foro";
export type Capa = TipoReporte | CapaForo;
export const CAPAS_FORO: CapaForo[] = ["mascotas", "objetos", "foro"];
export const capaDe = ({ tema }: EnMapa): CapaForo => (tema === "mascotas" || tema === "objetos" ? tema : "foro");
export interface Filtro {
  /** null: toda la ciudad. */
  barrio: string | null;
  /** Vacío: todas. */
  capas: Capa[];
}
export const SIN_FILTRO: Filtro = { barrio: null, capas: [] };

export const hayFiltro = (f: Filtro) => Boolean(f.barrio || f.capas.length);
export const nombreCapa = (c: Capa) => (c === "foro" ? "Foro" : c in TIPOS ? TIPOS[c as TipoReporte].nombre : TEMAS[c as "mascotas" | "objetos"].nombre);
export const iconoCapa = (c: Capa) => (c === "foro" ? "foro" : c in TIPOS ? TIPOS[c as TipoReporte].icono : TEMAS[c as "mascotas" | "objetos"].icono);

/** Un barrio y varios problemas a la vez: se tienen que cumplir las dos cosas. */
export const pasa = (f: Filtro, capa: Capa, barrio: string | null) =>
  (!f.barrio || f.barrio === barrio) && (!f.capas.length || f.capas.includes(capa));

export const conCapa = (f: Filtro, c: Capa): Filtro => ({
  ...f,
  capas: f.capas.includes(c) ? f.capas.filter((x) => x !== c) : [...f.capas, c],
});

export const resumen = (f: Filtro) => [barrioPorId(f.barrio)?.nombre, ...f.capas.map(nombreCapa)].filter(Boolean).join(" · ");

/** Cuántas cosas hay de cada capa y en cada barrio, para no elegir a ciegas. */
export function contar(f: Filtro, avisos: Aviso[], foro: EnMapa[]) {
  const cosas = [
    ...avisos.map((a) => ({ capa: a.tipo as Capa, barrio: a.reportes[0].barrio })),
    ...foro.map((p) => ({ capa: capaDe(p) as Capa, barrio: p.lugar.barrio })),
  ];
  return {
    capa: (c: Capa) => cosas.filter((x) => x.capa === c && pasa({ ...f, capas: [] }, x.capa, x.barrio)).length,
    barrio: (b: string) => cosas.filter((x) => x.barrio === b && pasa({ ...f, barrio: null }, x.capa, x.barrio)).length,
    total: cosas.filter((x) => pasa(f, x.capa, x.barrio)).length,
  };
}
