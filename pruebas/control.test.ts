import { expect, test } from "vitest";
import { memoria } from "@/lib/almacen";
import { estado, reportar, votar } from "@/lib/acciones";
import { buscar } from "@/lib/buscar";
import { entidadDe } from "@/lib/entidades";
import { avisos, titulo } from "@/lib/reportes";
import { HORA, MIN } from "@/lib/tipos";

const T = Date.parse("2026-12-26T20:00:00Z");
const p = (n: number) => ({ dispositivo: `d${n}`, red: `r${n}` });
const lugar = { lat: -25.6089, lng: -54.5775 };

test("un control se ve con su lugar, no va a ninguna entidad y no pasa de 3 horas", async () => {
  const db = memoria();
  const { id } = await reportar(db, p(0), "control", lugar, T);
  expect((await reportar(db, p(1), "control", lugar, T + MIN)).que).toBe("sumado");
  expect(entidadDe("control")).toBeNull();
  expect(titulo(avisos((await estado(db, T + MIN)).reportes)[0])).toMatch(/^Control de tránsito en /);
  for (let h = 1; h < 6; h++) await votar(db, p(h + 1), [id], "si", T + h * 30 * MIN);
  expect((await estado(db, T + 3 * HORA - MIN)).reportes).toHaveLength(1);
  expect((await estado(db, T + 3 * HORA + MIN)).reportes).toHaveLength(0);
});

test("no queda anotado dónde hubo controles", async () => {
  const db = memoria();
  const { id } = await reportar(db, p(0), "control", lugar, T);
  await votar(db, p(1), [id], "no", T + MIN);
  await votar(db, p(2), [id], "no", T + MIN);
  expect((await estado(db, T + 2 * MIN)).reportes).toEqual([]);
  expect(await db.hgetall("metricas:2026-12")).toEqual({});
  await reportar(db, p(3), "bache", lugar, T);
  expect(Object.keys(await db.hgetall("metricas:2026-12"))).toHaveLength(1);
});

test("se encuentra buscando control, policial u operativo", () => {
  for (const q of ["control", "control policial", "operativo"]) expect(buscar(q).resultados.some((r) => r.tipo === "capa" && r.capa === "control"), q).toBe(true);
});
