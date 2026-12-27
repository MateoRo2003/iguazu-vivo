// Cuentas públicas. Los reportes se borran al vencer; acá queda solo cuántos hubo por día, tipo y barrio.

import type { Almacen } from "./almacen";
import { barrioPorId } from "./barrios";
import type { Caso } from "./avisar";
import { entidad, entidadDe, LISTA_ENTIDADES, type IdEntidad } from "./entidades";
import { DIA, HORA, LISTA_TIPOS, MIN, TIPOS, type TipoReporte } from "./tipos";

/** `minutos`: lo que tardaron, sumado, los que se resolvieron. */
export type Cuenta = "avisos" | "resueltos" | "minutos" | "casos" | "correos";
export const PERIODOS = [7, 30, 90] as const;
export type Periodo = (typeof PERIODOS)[number];

export const CASOS = "casos";
const CASOS_A_MOSTRAR = 40;

/** Día de Argentina (UTC-3 todo el año). */
export const diaDe = (t: number) => new Date(t - 3 * HORA).toISOString().slice(0, 10);
export const metricasDelMes = (dia: string) => `metricas:${dia.slice(0, 7)}`;

export async function anotar(db: Almacen, que: Cuenta, r: { tipo: TipoReporte; barrio: string | null }, cuando: number, n = 1) {
  const dia = diaDe(cuando);
  await db.hincrby(metricasDelMes(dia), [dia, r.tipo, r.barrio ?? "", que].join("|"), n);
}

/** Lo que no es de un problema en particular. Va por día, sin nada de quién fue. `detalle`: la hora, la entidad o si usa la app instalada. */
export type Uso = "hora" | "confirma" | "reclamo" | "visita";
export const usoDelMes = (dia: string) => `uso:${dia.slice(0, 7)}`;
export async function anotarUso(db: Almacen, que: Uso, detalle: string, cuando: number, n = 1) {
  const dia = diaDe(cuando);
  await db.hincrby(usoDelMes(dia), [dia, que, detalle].join("|"), n);
}

/** Hora de Argentina, de 0 a 23. */
export const horaDe = (t: number) => new Date(t - 3 * HORA).getUTCHours();
/** Cuándo empieza el período: a las 0 de Argentina del primer día. */
export const inicioDe = (dias: number, ahora: number) => Date.parse(`${diaDe(ahora - (dias - 1) * DIA)}T03:00:00Z`);

/** Un aviso nuevo, o uno que se arrepintieron de hacer (`n` = -1). */
export const anotarAviso = (db: Almacen, r: { tipo: TipoReporte; barrio: string | null }, cuando: number, n = 1) =>
  !TIPOS[r.tipo].sinHistorial && Promise.all([anotar(db, "avisos", r, cuando, n), anotarUso(db, "hora", String(horaDe(cuando)), cuando, n)]);

/** Alguien avisó que ya no está. */
export const anotarResuelto = (db: Almacen, r: { tipo: TipoReporte; barrio: string | null; creado: number }, ahora: number) =>
  !TIPOS[r.tipo].sinHistorial && Promise.all([anotar(db, "resueltos", r, ahora), anotar(db, "minutos", r, ahora, Math.round((ahora - r.creado) / MIN))]);

export interface Tramo { desde: string; hasta: string; n: number }
export interface Resumen {
  dias: Periodo;
  avisos: number;
  resueltos: number;
  /** Cuánto pasó, en promedio, entre el aviso y que dijeran que ya no está. */
  tardo: number | null;
  confirmaciones: number;
  /** Lo mismo, en los días de antes. null: todavía no había datos. */
  antes: { avisos: number; resueltos: number; visitas: number } | null;
  tipos: { tipo: TipoReporte; nombre: string; n: number; tardo: number | null }[];
  barrios: { id: string; nombre: string; n: number }[];
  /** Por día o, en 90 días, por semana. */
  barras: Tramo[];
  /** Avisos según la hora, de 0 a 23. */
  horas: number[];
  visitas: { total: number; instalada: number; barras: Tramo[] };
  entidades: { id: IdEntidad; avisos: number; resueltos: number; casos: number; correos: number; reclamos: number }[];
  ultimos: Caso[];
}

export async function resumen(db: Almacen, dias: Periodo, ahora = Date.now()): Promise<Resumen> {
  const doble = Array.from({ length: dias * 2 }, (_, i) => diaDe(ahora - (dias * 2 - 1 - i) * DIA));
  const lista = doble.slice(dias);
  const leer = (clave: (dia: string) => string) => Promise.all([...new Set(doble.map(clave))].map((m) => db.hgetall<number>(m)));
  const [meses, usos, casos] = await Promise.all([
    leer(metricasDelMes),
    leer(usoDelMes),
    db.lrange<Caso>(CASOS, 0, CASOS_A_MOSTRAR - 1),
  ]);
  const adentro = new Set(lista);
  const previos = new Set(doble.slice(0, dias));
  const todas = meses.flatMap((m) =>
    Object.entries(m).flatMap(([k, n]) => {
      const [dia, tipo, barrio, que] = k.split("|") as [string, TipoReporte, string, Cuenta];
      return TIPOS[tipo] ? [{ dia, tipo, barrio, que, n: Number(n) }] : [];
    }),
  );
  const filas = todas.filter((f) => adentro.has(f.dia));
  const uso = usos.flatMap((m) =>
    Object.entries(m).map(([k, n]) => {
      const [dia, que, detalle] = k.split("|") as [string, Uso, string];
      return { dia, que, detalle, n: Number(n) };
    }),
  );
  const usado = (que: Uso, detalle?: string, en = adentro) => uso.reduce((s, u) => s + (u.que === que && en.has(u.dia) && (detalle === undefined || u.detalle === detalle) ? u.n : 0), 0);
  const previo = (que: Cuenta) => todas.reduce((s, f) => s + (f.que === que && previos.has(f.dia) ? f.n : 0), 0);
  const antes = { avisos: previo("avisos"), resueltos: previo("resueltos"), visitas: usado("visita", undefined, previos) };
  type Fila = (typeof filas)[number];
  const suma = (que: Cuenta, si: (f: Fila) => boolean = () => true) => filas.reduce((s, f) => s + (f.que === que && si(f) ? f.n : 0), 0);
  const mayores = <T extends { n: number }>(xs: T[]) => xs.filter((x) => x.n > 0).sort((a, b) => b.n - a.n);

  const paso = dias > 31 ? 7 : 1;
  // Se agrupa desde el final, para que la última semana esté completa
  const enTramos = (cuantos: (tramo: string[]) => number): Tramo[] =>
    Array.from({ length: Math.ceil(dias / paso) }, (_, i) => {
      const fin = dias - i * paso;
      const tramo = lista.slice(Math.max(0, fin - paso), fin);
      return { desde: tramo[0], hasta: tramo[tramo.length - 1], n: cuantos(tramo) };
    }).reverse();
  const tardo = (si?: (f: Fila) => boolean) => (suma("resueltos", si) ? (suma("minutos", si) / suma("resueltos", si)) * MIN : null);
  const resueltos = suma("resueltos");
  return {
    dias,
    avisos: suma("avisos"),
    resueltos,
    tardo: tardo(),
    confirmaciones: usado("confirma"),
    antes: antes.avisos || antes.visitas ? antes : null,
    tipos: mayores(LISTA_TIPOS.map((tipo) => ({ tipo, nombre: TIPOS[tipo].nombre, n: suma("avisos", (f) => f.tipo === tipo), tardo: tardo((f) => f.tipo === tipo) }))),
    barrios: mayores(
      [...new Set(filas.map((f) => f.barrio))].map((id) => ({
        id,
        nombre: barrioPorId(id)?.nombre ?? "Fuera de los barrios marcados",
        n: suma("avisos", (f) => f.barrio === id),
      })),
    ),
    barras: enTramos((t) => suma("avisos", (f) => t.includes(f.dia))),
    horas: Array.from({ length: 24 }, (_, h) => usado("hora", String(h))),
    visitas: { total: usado("visita"), instalada: usado("visita", "app"), barras: enTramos((t) => usado("visita", undefined, new Set(t))) },
    entidades: LISTA_ENTIDADES.map((id) => {
      const suyo = (f: Fila) => entidadDe(f.tipo) === id;
      return { id, avisos: suma("avisos", suyo), resueltos: suma("resueltos", suyo), casos: suma("casos", suyo), correos: suma("correos", suyo), reclamos: usado("reclamo", id) };
    }),
    ultimos: casos.filter((c) => adentro.has(diaDe(c.cuando)) && entidad(c.entidad)),
  };
}
