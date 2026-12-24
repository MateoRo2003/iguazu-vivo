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
const delMes = (dia: string) => `metricas:${dia.slice(0, 7)}`;

export async function anotar(db: Almacen, que: Cuenta, r: { tipo: TipoReporte; barrio: string | null }, cuando: number, n = 1) {
  const dia = diaDe(cuando);
  await db.hincrby(delMes(dia), [dia, r.tipo, r.barrio ?? "", que].join("|"), n);
}

/** Alguien avisó que ya no está. */
export const anotarResuelto = (db: Almacen, r: { tipo: TipoReporte; barrio: string | null; creado: number }, ahora: number) =>
  Promise.all([anotar(db, "resueltos", r, ahora), anotar(db, "minutos", r, ahora, Math.round((ahora - r.creado) / MIN))]);

export interface Resumen {
  dias: Periodo;
  avisos: number;
  resueltos: number;
  /** Cuánto pasó, en promedio, entre el aviso y que dijeran que ya no está. */
  tardo: number | null;
  tipos: { tipo: TipoReporte; nombre: string; n: number }[];
  barrios: { id: string; nombre: string; n: number }[];
  /** Por día o, en 90 días, por semana. */
  barras: { desde: string; hasta: string; n: number }[];
  entidades: { id: IdEntidad; avisos: number; resueltos: number; casos: number; correos: number }[];
  ultimos: Caso[];
}

export async function resumen(db: Almacen, dias: Periodo, ahora = Date.now()): Promise<Resumen> {
  const lista = Array.from({ length: dias }, (_, i) => diaDe(ahora - (dias - 1 - i) * DIA));
  const [meses, casos] = await Promise.all([
    Promise.all([...new Set(lista.map(delMes))].map((m) => db.hgetall<number>(m))),
    db.lrange<Caso>(CASOS, 0, CASOS_A_MOSTRAR - 1),
  ]);
  const adentro = new Set(lista);
  const filas = meses.flatMap((m) =>
    Object.entries(m).flatMap(([k, n]) => {
      const [dia, tipo, barrio, que] = k.split("|") as [string, TipoReporte, string, Cuenta];
      return adentro.has(dia) && TIPOS[tipo] ? [{ dia, tipo, barrio, que, n: Number(n) }] : [];
    }),
  );
  type Fila = (typeof filas)[number];
  const suma = (que: Cuenta, si: (f: Fila) => boolean = () => true) => filas.reduce((s, f) => s + (f.que === que && si(f) ? f.n : 0), 0);
  const mayores = <T extends { n: number }>(xs: T[]) => xs.filter((x) => x.n > 0).sort((a, b) => b.n - a.n);

  const paso = dias > 31 ? 7 : 1;
  const resueltos = suma("resueltos");
  return {
    dias,
    avisos: suma("avisos"),
    resueltos,
    tardo: resueltos ? (suma("minutos") / resueltos) * MIN : null,
    tipos: mayores(LISTA_TIPOS.map((tipo) => ({ tipo, nombre: TIPOS[tipo].nombre, n: suma("avisos", (f) => f.tipo === tipo) }))),
    barrios: mayores(
      [...new Set(filas.map((f) => f.barrio))].map((id) => ({
        id,
        nombre: barrioPorId(id)?.nombre ?? "Fuera de los barrios marcados",
        n: suma("avisos", (f) => f.barrio === id),
      })),
    ),
    // Se agrupa desde el final, para que la última semana esté completa
    barras: Array.from({ length: Math.ceil(dias / paso) }, (_, i) => {
      const fin = dias - i * paso;
      const tramo = lista.slice(Math.max(0, fin - paso), fin);
      return { desde: tramo[0], hasta: tramo[tramo.length - 1], n: suma("avisos", (f) => tramo.includes(f.dia)) };
    }).reverse(),
    entidades: LISTA_ENTIDADES.map((id) => {
      const suyo = (f: Fila) => entidadDe(f.tipo) === id;
      return { id, avisos: suma("avisos", suyo), resueltos: suma("resueltos", suyo), casos: suma("casos", suyo), correos: suma("correos", suyo) };
    }),
    ultimos: casos.filter((c) => adentro.has(diaDe(c.cuando)) && entidad(c.entidad)),
  };
}
