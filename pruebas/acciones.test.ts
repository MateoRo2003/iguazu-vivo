import { beforeEach, expect, test } from "vitest";
import { cruzar, entrarFila, estado, reportar, salirFila, votar } from "@/lib/acciones";
import { memoria, type Almacen } from "@/lib/almacen";
import { avisos, titulo } from "@/lib/reportes";
import { HORA, MIN } from "@/lib/tipos";

const T = 1_800_000_000_000;
const p = (n: number) => ({ dispositivo: `d${n}`, red: `r${n}` });
const VILLA_ALTA = { lat: -25.6089, lng: -54.5775 };
const HERMOSO = { lat: -25.6283, lng: -54.5614 };
const FOZ = { lat: -25.5448, lng: -54.5851 };

let db: Almacen;
beforeEach(() => void (db = memoria()));

test("entrar y cruzar suma al tiempo del puente, una sola vez", async () => {
  await entrarFila(db, p(1), "ida", T);
  expect((await estado(db, T + 5 * MIN)).puente.ida).toMatchObject({ enFila: 1, minutos: null });
  await Promise.all([cruzar(db, p(1), T + 40 * MIN), cruzar(db, p(1), T + 40 * MIN).catch(() => null)]);
  const e = await estado(db, T + 41 * MIN);
  expect(e.puente.ida).toMatchObject({ minutos: 40, cruces: 1, enFila: 0 });
  expect(e.puente.vuelta.cruces).toBe(0);
  await expect(cruzar(db, p(1), T + 42 * MIN)).rejects.toThrow("No figurás");
});

test("salirse, cruzar al instante o pasadas 4 horas no deja un cruce", async () => {
  await entrarFila(db, p(1), "ida", T);
  await salirFila(db, p(1));
  await entrarFila(db, p(2), "ida", T);
  await expect(cruzar(db, p(2), T + 10_000)).rejects.toThrow("Recién entraste");
  await expect(cruzar(db, p(2), T + 4 * HORA)).rejects.toThrow("No figurás");
  expect((await estado(db, T + 4 * HORA)).puente.ida).toMatchObject({ cruces: 0, enFila: 0, ultimo: null });
});

test("un reporte lleva barrio, vence solo y no muestra quién lo hizo", async () => {
  await reportar(db, p(1), "luz", VILLA_ALTA, T);
  const [r] = (await estado(db, T)).reportes;
  expect(r).toMatchObject({ tipo: "luz", barrio: "villa-alta", lugar: null, confirmaciones: 0, vence: T + 4 * HORA });
  expect(r).not.toHaveProperty("quien");
  expect(Object.values(r)).not.toContain("d1");
  expect((await estado(db, T + 4 * HORA)).reportes).toHaveLength(0);
  expect(await db.hgetall("reportes")).toEqual({});
});

test("rechaza puntos de afuera del municipio", async () => {
  await expect(reportar(db, p(1), "luz", FOZ, T)).rejects.toThrow("fuera de Puerto Iguazú");
});

test("confirmar extiende, no vale para lo propio ni dos veces", async () => {
  const { id } = await reportar(db, p(1), "luz", VILLA_ALTA, T);
  expect(await votar(db, p(1), [id], "si", T)).toBe(0);
  expect(await votar(db, p(2), [id], "si", T + 3 * HORA)).toBe(1);
  expect(await votar(db, p(2), [id], "si", T + 3 * HORA)).toBe(0);
  const [r] = (await estado(db, T + 3 * HORA)).reportes;
  expect(r).toMatchObject({ confirmaciones: 1, vence: T + 7 * HORA });
});

test("se baja con dos avisos, o con uno si es de quien lo cargó", async () => {
  const a = await reportar(db, p(1), "calle", VILLA_ALTA, T);
  await votar(db, p(2), [a.id], "no", T);
  expect((await estado(db, T)).reportes).toHaveLength(1);
  await votar(db, p(3), [a.id], "no", T);
  expect((await estado(db, T)).reportes).toHaveLength(0);

  const b = await reportar(db, p(1), "luz", HERMOSO, T);
  await votar(db, p(1), [b.id], "no", T);
  expect((await estado(db, T)).reportes).toHaveLength(0);
});

test("el mismo accidente se suma en vez de repetirse", async () => {
  const a = await reportar(db, p(1), "accidente", VILLA_ALTA, T);
  const b = await reportar(db, p(2), "accidente", { ...VILLA_ALTA, lat: VILLA_ALTA.lat + 0.0003 }, T);
  expect(b).toEqual({ id: a.id, que: "sumado" });
  const e = await estado(db, T);
  expect(e.reportes).toHaveLength(1);
  expect(titulo(avisos(e.reportes)[0])).toMatch(/^Accidente en .+ – tránsito lento$/);
});

test("tres cortes en un barrio se agrupan, y para bajarlos hace falta más gente cuantos más son", async () => {
  await reportar(db, p(1), "luz", VILLA_ALTA, T);
  expect((await reportar(db, p(1), "luz", { ...VILLA_ALTA, lat: -25.6092 }, T)).que).toBe("repetido");
  for (let i = 2; i <= 9; i++) await reportar(db, p(i), "luz", VILLA_ALTA, T);
  await reportar(db, p(1), "luz", HERMOSO, T);
  const ver = async () => avisos((await estado(db, T)).reportes);
  const grupo = (await ver()).find((a) => a.zona);
  expect(await ver()).toHaveLength(2);
  expect(grupo).toMatchObject({ zona: "villa-alta" });
  expect(grupo!.reportes).toHaveLength(9);
  expect(titulo(grupo!)).toBe("Corte de luz en Villa Alta");

  const ids = grupo!.reportes.map((r) => r.id);
  await votar(db, p(20), ids, "no", T);
  await votar(db, p(21), ids, "no", T);
  expect((await ver()).some((a) => a.zona)).toBe(true);
  await votar(db, p(22), ids, "no", T);
  expect((await ver()).some((a) => a.zona)).toBe(false);
});

test("límite por dispositivo", async () => {
  for (let i = 0; i < 8; i++) await reportar(db, p(1), "luz", VILLA_ALTA, T);
  await expect(reportar(db, p(1), "luz", VILLA_ALTA, T)).rejects.toThrow("muchas acciones");
});
