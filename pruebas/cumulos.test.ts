import { expect, test } from "vitest";
import { agrupar } from "@/lib/cumulos";

test("junta lo que se tapa y no pierde ninguna marca", () => {
  const marcas = [{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 100, y: 0 }, { x: 105, y: 0 }, { x: 300, y: 300 }];
  const grupos = agrupar(marcas, 40);
  expect(grupos.map((g) => g.length)).toEqual([2, 2, 1]);
  expect(grupos.flat()).toHaveLength(marcas.length);
  expect(agrupar(marcas, 0)).toHaveLength(marcas.length);
  expect(agrupar([], 40)).toEqual([]);
});

test("las sueltas nunca quedan tapándose", () => {
  const marcas = Array.from({ length: 200 }, (_, i) => ({ x: (i * 37) % 375, y: (i * 91) % 600 }));
  const primeras = agrupar(marcas, 44).map(([a]) => a);
  for (const a of primeras) for (const b of primeras) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(44);
});
