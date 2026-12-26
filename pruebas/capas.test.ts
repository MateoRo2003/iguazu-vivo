import { expect, test } from "vitest";
import { reportar } from "@/lib/acciones";
import { memoria } from "@/lib/almacen";
import { BARRIOS, barrioPorId, colorear, hectareas, vecinos } from "@/lib/barrios";
import { buscar } from "@/lib/buscar";
import { callesEn, enIguazu } from "@/lib/calles";
import { entidadDe } from "@/lib/entidades";
import { conExtra } from "@/lib/extras";
import { LISTA_GRUPOS_LUGAR, LUGARES } from "@/lib/lugares";

test("todos los lugares están en Iguazú, con nombre y sin repetir", () => {
  expect(LUGARES.length).toBeGreaterThan(150);
  expect(new Set(LUGARES.map((l) => l.id)).size).toBe(LUGARES.length);
  expect(LUGARES.filter((l) => !l.nombre || !enIguazu(l) || !LISTA_GRUPOS_LUGAR.includes(l.grupo))).toEqual([]);
  for (const g of LISTA_GRUPOS_LUGAR) expect(LUGARES.some((l) => l.grupo === g)).toBe(true);
});

test("los lugares se encuentran con el buscador", () => {
  const primero = (t: string) => buscar(t).resultados[0];
  expect(primero("hospital")).toMatchObject({ tipo: "sitio", nombre: "Hospital SAMIC Dra. Marta Schwartz" });
  expect(primero("escuela 722")).toMatchObject({ tipo: "sitio", nombre: "Escuela 722" });
  expect(primero("comisaria segunda")).toMatchObject({ tipo: "sitio", nombre: "Comisaría Segunda" });
  // Las calles y los barrios siguen primero
  expect(primero("victoria aguirre")).toMatchObject({ tipo: "calle" });
  expect(primero("centro")).toMatchObject({ tipo: "barrio" });
});

test("superficie, calles y colores de los barrios", () => {
  expect(hectareas({ id: "x", nombre: "x", aproximado: false, borde: [[-54.57, -25.61], [-54.569, -25.61], [-54.569, -25.609], [-54.57, -25.609]] })).toBeCloseTo(1.11, 1);
  expect(BARRIOS.every((b) => hectareas(b) > 0.5)).toBe(true);
  expect(callesEn(barrioPorId("centro")!.borde)).toBeGreaterThan(10);
  const c = colorear();
  expect(c.size).toBe(BARRIOS.length);
  // Dos barrios pegados nunca quedan del mismo color
  const iguales = [...vecinos()].flatMap(([id, vs]) => [...vs].filter((v) => c.get(v) === c.get(id)).map((v) => `${id}/${v}`));
  expect(iguales).toEqual([]);
  expect([...vecinos().values()].filter((v) => v.size).length).toBeGreaterThan(30);
});

test("sumar y sacar una capa", () => {
  expect(conExtra(conExtra([], "barrios"), "salud")).toEqual(["barrios", "salud"]);
  expect(conExtra(["barrios", "salud"], "barrios")).toEqual(["salud"]);
});

test("el tránsito lento se avisa en la cuadra y no va a ninguna entidad", async () => {
  expect(entidadDe("lento")).toBeNull();
  const db = memoria();
  const lugar = { lat: -25.6089, lng: -54.5775 };
  expect((await reportar(db, { dispositivo: "a", red: "a" }, "lento", lugar)).que).toBe("nuevo");
  expect((await reportar(db, { dispositivo: "b", red: "b" }, "lento", lugar)).que).toBe("sumado");
});
