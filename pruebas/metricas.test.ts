import { beforeEach, expect, test } from "vitest";
import { contarReclamo, contarVisita, crucesDesde, cruzar, entrarFila, estado, reportar, votar } from "@/lib/acciones";
import { memoria, type Almacen } from "@/lib/almacen";
import { cuentasForo, publicar, resolver, type Usuario } from "@/lib/foro";
import { horaDe, inicioDe, resumen } from "@/lib/metricas";
import { historial, transito, type Cruce } from "@/lib/puente";
import { DIA, HORA, MIN } from "@/lib/tipos";

/** 15/6/2026, 14:30 en Iguazú. */
const T = Date.parse("2026-06-15T17:30:00Z");
const p = (n: number) => ({ dispositivo: `d${n}`, red: `r${n}` });
const VILLA_ALTA = { lat: -25.6089, lng: -54.5775 };

let db: Almacen;
beforeEach(() => void (db = memoria()));

test("el día y la hora son los de Iguazú", () => {
  expect(horaDe(T)).toBe(14);
  expect(horaDe(Date.parse("2026-06-15T01:00:00Z"))).toBe(22);
  expect(new Date(inicioDe(1, T)).toISOString()).toBe("2026-06-15T03:00:00.000Z");
  expect(new Date(inicioDe(7, T)).toISOString()).toBe("2026-06-09T03:00:00.000Z");
});

test("sin datos todo da cero y nada se rompe", async () => {
  const r = await resumen(db, 30, T);
  expect(r).toMatchObject({ avisos: 0, resueltos: 0, confirmaciones: 0, visitas: { total: 0, instalada: 0 } });
  expect(r.horas).toEqual(Array(24).fill(0));
  expect(await cuentasForo(db, 0)).toEqual({ publicaciones: 0, respuestas: 0, aparecieron: 0, temas: [] });
  expect(historial("ida", [], horaDe)).toMatchObject({ cruces: 0, minutos: null });
});

test("cuenta la hora de cada aviso y los votos, y compara con el período anterior", async () => {
  await reportar(db, p(1), "luz", VILLA_ALTA, T - 8 * DIA);
  await reportar(db, p(1), "bache", VILLA_ALTA, T);
  await votar(db, p(2), [(await estado(db, T)).reportes[0].id], "si", T + MIN);
  const r = await resumen(db, 7, T + 2 * MIN);
  expect(r).toMatchObject({ avisos: 1, confirmaciones: 1, antes: { avisos: 1 } });
  expect(r.horas[14]).toBe(1);
  expect(r.horas.reduce((a, b) => a + b)).toBe(1);
});

test("visitas y reclamos se cuentan, con un tope por conexión", async () => {
  await contarVisita(db, "r1", false, T);
  await contarVisita(db, "r2", true, T);
  for (let i = 0; i < 40; i++) await contarReclamo(db, "r1", "imas", T);
  const r = await resumen(db, 7, T);
  expect(r.visitas).toMatchObject({ total: 2, instalada: 1 });
  expect(r.entidades.find((e) => e.id === "imas")!.reclamos).toBe(30);
});

test("el historial del puente separa sentidos y calla los horarios con pocos cruces", async () => {
  const c = (sentido: Cruce["sentido"], entro: number, min: number): Cruce => ({ sentido, entro, cruzo: entro + min * MIN });
  const h = historial("ida", [c("ida", T, 20), c("ida", T, 30), c("ida", T - DIA, 40), c("ida", T + 6 * HORA, 90), c("vuelta", T, 5)], horaDe);
  expect(h.cruces).toBe(4);
  expect(h.franjas.find((f) => f.desde === 12)).toMatchObject({ cruces: 3, minutos: 30 });
  expect(h.franjas.find((f) => f.desde === 18)).toMatchObject({ cruces: 1, minutos: null });

  await entrarFila(db, p(1), "ida", T);
  await cruzar(db, p(1), T + 30 * MIN);
  expect(await crucesDesde(db, T)).toHaveLength(1);
  expect(await crucesDesde(db, T + HORA)).toHaveLength(0);
});

test("el foro cuenta lo publicado y lo que apareció", async () => {
  const admin: Usuario = { id: "u-admin", admin: true };
  const { id } = await publicar(db, admin, { tema: "objetos", clase: "perdido", titulo: "Perdí las llaves", texto: "Por la plaza San Martín.", anonimo: true });
  await publicar(db, admin, { tema: "preguntas", titulo: "¿Dónde arreglan bicis?", texto: "Busco un lugar por el centro.", anonimo: true });
  await resolver(db, admin, id, true);
  expect(await cuentasForo(db, 0)).toMatchObject({ publicaciones: 2, aparecieron: 1 });
  expect(await cuentasForo(db, Date.now() + DIA)).toMatchObject({ publicaciones: 0 });
});

test("el tránsito de Google se abre para el lado que corresponde", () => {
  const [ida, vuelta] = [transito("ida"), transito("vuelta")].map((u) => new URL(u).searchParams);
  expect(ida.get("origin")).toBe(vuelta.get("destination"));
  expect(Number(ida.get("origin")!.split(",")[0])).toBeLessThan(Number(ida.get("destination")!.split(",")[0]));
});
