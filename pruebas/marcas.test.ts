import { describe, expect, it } from "vitest";
import { acomodar, ICONO, PUNTO, type Marca } from "../src/lib/marcas";

const m = (x: number, y: number, peso = 1, icono = true): Marca => ({ x, y, peso, icono });

describe("marcas del mapa", () => {
  it("con lugar, cada una va con su ícono y donde es", () => {
    expect(acomodar([m(0, 0), m(200, 0)], 44)).toEqual([{ icono: true, dx: 0, dy: 0 }, { icono: true, dx: 0, dy: 0 }]);
  });
  it("si dos se tapan, el ícono es de la que más pesa y la otra queda en punto al lado", () => {
    const [a, b] = acomodar([m(0, 0, 1), m(10, 0, 9)], 44);
    expect(b).toEqual({ icono: true, dx: 0, dy: 0 });
    expect(a.icono).toBe(false);
    expect(Math.hypot(0 + a.dx - 10, a.dy)).toBeGreaterThanOrEqual(ICONO + PUNTO - 1);
  });
  it("de lejos deja más aire entre íconos, sin perder ninguna", () => {
    const varias = [m(0, 0, 3), m(60, 0, 2), m(120, 0, 1)];
    expect(acomodar(varias, 44).map((p) => p.icono)).toEqual([true, true, true]);
    expect(acomodar(varias, 104).map((p) => p.icono)).toEqual([true, false, true]);
  });
  it("lo que no merece ícono va siempre en punto", () => {
    expect(acomodar([m(0, 0, 1, false)], 44)).toEqual([{ icono: false, dx: 0, dy: 0 }]);
  });
  it("varias en el mismo lugar se separan todas", () => {
    const n = 12;
    const puestas = acomodar(Array.from({ length: n }, () => m(50, 50, 1, false)), 44);
    const lugares = new Set(puestas.map((p) => `${p.dx},${p.dy}`));
    expect(lugares.size).toBe(n);
  });
  it("no pone nada arriba de lo que ya estaba", () => {
    const [p] = acomodar([m(5, 0)], 44, [{ x: 0, y: 0, r: 18 }]);
    expect(p.icono).toBe(false);
    expect(Math.hypot(5 + p.dx, p.dy)).toBeGreaterThanOrEqual(18 + PUNTO - 1);
  });
});
