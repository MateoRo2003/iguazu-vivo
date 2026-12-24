import { expect, test } from "vitest";
import type { Resultado } from "@/lib/buscar";
import { CALLES } from "@/lib/calles";
import { BARRIOS_SUGERIDOS, CALLES_SUGERIDAS, conReciente, MAX_RECIENTES } from "@/lib/sugerencias";

test("todo lo que se sugiere existe en el mapa", () => {
  for (const c of CALLES_SUGERIDAS) expect(CALLES.has(c), c).toBe(true);
  expect(BARRIOS_SUGERIDOS).toHaveLength(6);
});

test("lo último que se buscó va primero, sin repetir y con tope", () => {
  const calle = (nombre: string): Resultado => ({ tipo: "calle", nombre, detalle: "" });
  const r = ["A", "B", "C", "A", "D", "E"].reduce((v, n) => conReciente(v, calle(n)), [] as Resultado[]);
  expect(r.map((x) => x.nombre)).toEqual(["E", "D", "A", "C"]);
  expect(r).toHaveLength(MAX_RECIENTES);
});
