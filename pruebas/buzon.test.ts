import { beforeEach, expect, test } from "vitest";
import { memoria, type Almacen } from "@/lib/almacen";
import { enMapa } from "@/lib/buzon";
import type { Usuario } from "@/lib/foro";
import { buzon, GUARDA_BUZON, sacarDelBuzon, sugerir } from "@/lib/recibir";

const T = Date.parse("2026-06-15T17:30:00Z");
const p = (n: number) => ({ dispositivo: `d${n}`, red: `r${n}` });
const admin = { id: "a", admin: true } as Usuario;
const vecino = { id: "v", admin: false } as Usuario;
let db: Almacen;
beforeEach(() => void (db = memoria()));

test("la sugerencia le llega a quien administra, y a nadie más", async () => {
  await sugerir(db, p(1), { tema: "barrio", texto: "Se llama distinto", donde: "Barrio Centro", mapa: { barrio: "centro" } }, T);
  expect(await buzon(db, admin, T)).toMatchObject([{ tema: "barrio", texto: "Se llama distinto", creado: T }]);
  await expect(buzon(db, vecino, T)).rejects.toThrow("permiso");
  const [{ id }] = await buzon(db, admin, T);
  await expect(sacarDelBuzon(db, vecino, id)).rejects.toThrow("permiso");
  await sacarDelBuzon(db, admin, id);
  expect(await buzon(db, admin, T)).toEqual([]);
});

test("hay un tope por día y por teléfono", async () => {
  for (let i = 0; i < 5; i++) await sugerir(db, p(1), { tema: "otro", texto: "Hola a todos" }, T);
  await expect(sugerir(db, p(1), { tema: "otro", texto: "Hola a todos" }, T)).rejects.toThrow("mañana");
  await sugerir(db, p(2), { tema: "otro", texto: "Hola a todos" }, T);
  expect(await buzon(db, admin, T)).toHaveLength(6);
});

test("se borran solas al vencer", async () => {
  await sugerir(db, p(1), { tema: "mejora", texto: "Una idea", contacto: "3757 000000" }, T);
  expect(await buzon(db, admin, T + GUARDA_BUZON - 1)).toHaveLength(1);
  expect(await buzon(db, admin, T + GUARDA_BUZON)).toEqual([]);
  expect(await db.hgetall("buzon")).toEqual({});
});

test("lleva a lo que se estaba mirando", () => {
  expect(enMapa({ barrio: "centro" })).toBe("/?ver=barrio&id=centro");
  expect(enMapa({ en: "-25.6,-54.57" })).toBe("/?ver=lugar&en=-25.6%2C-54.57");
});
