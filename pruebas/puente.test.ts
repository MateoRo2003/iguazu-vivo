import { expect, test } from "vitest";
import { mediana, resumir, type Cruce } from "@/lib/puente";
import { HORA, MIN } from "@/lib/tipos";

const T = 1_800_000_000_000;
const cruce = (haceMin: number, tardoMin: number, sentido: Cruce["sentido"] = "ida"): Cruce => ({
  sentido,
  cruzo: T - haceMin * MIN,
  entro: T - (haceMin + tardoMin) * MIN,
});

test("mediana", () => {
  expect(mediana([])).toBeNull();
  expect(mediana([30, 10, 20])).toBe(20);
  expect(mediana([10, 20, 30, 100])).toBe(25);
});

test("usa solo los cruces de los últimos 30 minutos y del mismo sentido", () => {
  const r = resumir("ida", [cruce(2, 40), cruce(5, 90, "vuelta"), cruce(10, 20), cruce(20, 45), cruce(31, 5)], [], T);
  expect(r).toMatchObject({ minutos: 40, cruces: 3, ultimo: { tardo: 40, cuando: T - 2 * MIN } });
});

test("sin cruces recientes muestra el último dato", () => {
  expect(resumir("ida", [cruce(50, 35)], [], T)).toMatchObject({ minutos: null, cruces: 0, ultimo: { tardo: 35, cuando: T - 50 * MIN } });
});

test("sin datos", () => {
  expect(resumir("vuelta", [], [], T)).toEqual({ minutos: null, cruces: 0, ultimo: null, enFila: 0, esperaDesde: null, cola: null, confirmado: false });
});

test("no cuenta en la fila a quien se olvidó de avisar que cruzó ni a los de más de 4 horas", () => {
  const filas = [
    { sentido: "ida" as const, entro: T - 100 * MIN }, // entró antes que uno que ya cruzó
    { sentido: "ida" as const, entro: T - 25 * MIN },
    { sentido: "ida" as const, entro: T - 5 * MIN },
    { sentido: "vuelta" as const, entro: T - 5 * HORA },
  ];
  expect(resumir("ida", [cruce(5, 40)], filas, T)).toMatchObject({ enFila: 2, esperaDesde: T - 25 * MIN });
  expect(resumir("vuelta", [], filas, T).enFila).toBe(0);
});
