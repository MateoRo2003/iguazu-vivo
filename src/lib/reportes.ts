// Reglas de los reportes: vigencia, bajas y agrupado por barrio. Sin base de datos.

import { barrioPorId } from "./barrios";
import { abreviar, mayuscula } from "./textos";
import { PARA_AGRUPAR, PARA_BAJAR, TIPOS, type Reporte, type TipoReporte } from "./tipos";

/** Lo que se guarda. `quien` nunca sale del servidor. */
export type ReporteGuardado = Omit<Reporte, "vence" | "confirmaciones"> & { quien: string };
export type Votos = Record<string, number>;

export const venceEn = (r: ReporteGuardado, votos: Votos) =>
  Math.min(Math.max(votos[`${r.id}:vence`] ?? 0, r.creado + TIPOS[r.tipo].dura), r.creado + (TIPOS[r.tipo].tope ?? Infinity));

const clave = (r: { tipo: TipoReporte; barrio: string | null }) => `${r.tipo}|${r.barrio}`;

/**
 * Reportes para mostrar. Con muchos reportes en un barrio hacen falta más avisos para bajarlos:
 * que le vuelva la luz a dos casas no quiere decir que volvió en todo el barrio.
 */
export function vigentes(todos: ReporteGuardado[], votos: Votos, ahora: number): Reporte[] {
  const vivos = todos.filter((r) => venceEn(r, votos) > ahora);
  const porGrupo = new Map<string, number>();
  for (const r of vivos) porGrupo.set(clave(r), (porGrupo.get(clave(r)) ?? 0) + 1);

  return vivos
    .filter((r) => {
      const n = TIPOS[r.tipo].porBarrio && r.barrio ? (porGrupo.get(clave(r)) ?? 1) : 1;
      return (votos[`${r.id}:no`] ?? 0) < Math.max(PARA_BAJAR, Math.ceil(n / 3));
    })
    .sort((a, b) => b.creado - a.creado)
    .map(({ id, tipo, lat, lng, barrio, lugar, creado, ...resto }) => ({
      id,
      tipo,
      lat,
      lng,
      barrio,
      lugar,
      creado,
      vence: venceEn({ id, tipo, lat, lng, barrio, lugar, creado, ...resto }, votos),
      confirmaciones: votos[`${id}:si`] ?? 0,
    }));
}

/** Lo que se ve en el mapa y en la lista: un reporte suelto o un barrio entero. */
export interface Aviso {
  clave: string;
  tipo: TipoReporte;
  reportes: Reporte[];
  /** Id del barrio si se pinta entero. */
  zona: string | null;
}

export function avisos(reportes: Reporte[]): Aviso[] {
  const grupos = new Map<string, Reporte[]>();
  for (const r of reportes) {
    const k = TIPOS[r.tipo].porBarrio && r.barrio ? clave(r) : r.id;
    grupos.set(k, [...(grupos.get(k) ?? []), r]);
  }
  return [...grupos].flatMap(([k, rs]): Aviso[] =>
    rs.length >= PARA_AGRUPAR
      ? [{ clave: k, tipo: rs[0].tipo, reportes: rs, zona: rs[0].barrio }]
      : rs.map((r) => ({ clave: r.id, tipo: r.tipo, reportes: [r], zona: null })),
  );
}

/** Cuánto falta para que se borre solo. */
export const leQueda = (a: Aviso, ahora: number) => Math.max(...a.reportes.map((r) => r.vence)) - ahora;
/** Hace rato que nadie lo confirma: en el mapa se ve apagado. */
export const porIrse = (a: Aviso, ahora: number) => leQueda(a, ahora) < TIPOS[a.tipo].dura / 3;

export function titulo(a: Aviso): string {
  const r = a.reportes[0];
  const barrio = barrioPorId(r.barrio)?.nombre;
  const donde = TIPOS[a.tipo].porBarrio ? barrio : (r.lugar ?? barrio);
  // De un accidente se informa el tránsito, no el hecho
  return `${TIPOS[a.tipo].nombre}${donde ? ` en ${donde}` : ""}${a.tipo === "accidente" ? " – tránsito lento" : ""}`;
}

/** Solo el lugar, para los renglones que ya dicen de qué se trata: "Av. Brasil, entre…" o el barrio. */
export function donde(a: Aviso): string {
  const r = a.reportes[0];
  const barrio = barrioPorId(r.barrio)?.nombre;
  return mayuscula(abreviar((TIPOS[a.tipo].porBarrio ? barrio : (r.lugar ?? barrio)) ?? "Puerto Iguazú"));
}
