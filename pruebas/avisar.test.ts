import { beforeEach, expect, test } from "vitest";
import { estado, reportar, votar } from "@/lib/acciones";
import { memoria, type Almacen } from "@/lib/almacen";
import { avisarEntidades, redactar, type Correo, type Salidas } from "@/lib/avisar";
import { cuadraDe } from "@/lib/calles";
import { diaDe, resumen } from "@/lib/metricas";
import { DIA, HORA, MIN, type TipoReporte } from "@/lib/tipos";
import trazadas from "@/datos/calles-trazadas.json";

const T = Date.UTC(2026, 11, 10, 15);
const p = (n: number) => ({ dispositivo: `d${n}`, red: `r${n}` });
const VILLA_ALTA = { lat: -25.6089, lng: -54.5775 };

let db: Almacen;
let salieron: Correo[];
let salidas: Salidas;
beforeEach(() => {
  db = memoria();
  salieron = [];
  salidas = { activo: true, correos: (id) => (id === "energia" ? [] : [`${id}@prueba.test`]), enviar: async (c) => void salieron.push(c) };
});

const avisar = async (ahora: number, s = salidas) => avisarEntidades(db, (await estado(db, ahora)).reportes, ahora, s);
const tres = async (tipo: TipoReporte, ahora = T) => {
  for (const n of [1, 2, 3]) await reportar(db, p(n), tipo, VILLA_ALTA, ahora);
};

test("escribe recién con 3 vecinos, una sola vez, y sin datos de nadie", async () => {
  await reportar(db, p(1), "agua", VILLA_ALTA, T);
  await reportar(db, p(2), "agua", VILLA_ALTA, T);
  expect(await avisar(T)).toEqual([]);
  await reportar(db, p(3), "agua", VILLA_ALTA, T);
  await Promise.all([avisar(T), avisar(T)]);
  await reportar(db, p(4), "agua", VILLA_ALTA, T);
  await avisar(T + MIN);
  expect(salieron).toHaveLength(1);
  expect(salieron[0]).toMatchObject({ para: ["imas@prueba.test"], asunto: "Corte de agua en Barrio Villa Alta: avisaron 3 vecinos" });
  expect(salieron[0].texto).toContain("10/12/2026, 12:00");
  expect(salieron[0].texto).not.toMatch(/d1|r1|25\.60/); // en un corte tampoco va el punto
});

test("un corte que sigue se vuelve a avisar a las 12 horas", async () => {
  await tres("agua");
  await avisar(T);
  const { id } = await reportar(db, p(1), "agua", VILLA_ALTA, T);
  for (const h of [5, 10]) await votar(db, p(8 + h), [id], "si", T + h * HORA);
  await avisar(T + 11 * HORA);
  expect(salieron).toHaveLength(1);
  await avisar(T + 13 * HORA);
  expect(salieron).toHaveLength(2);
});

test("lo de la calle va a la Municipalidad con el punto; un accidente no va a nadie", async () => {
  await tres("bache");
  await tres("accidente");
  await avisar(T);
  expect(salieron.map((c) => c.para[0])).toEqual(["municipalidad@prueba.test"]);
  expect(salieron[0].texto).toContain("mlat=-25.6089");
});

test("sin dirección, apagado o si falla, el caso queda anotado y no se cuenta como correo", async () => {
  await tres("luz");
  expect(await avisar(T)).toMatchObject([{ entidad: "energia", correo: "sin-correo" }]);
  await tres("agua");
  expect(await avisar(T, { ...salidas, activo: false })).toMatchObject([{ correo: "apagado" }]);
  await tres("bache");
  expect(await avisar(T, { ...salidas, enviar: () => Promise.reject(new Error("caído")) })).toMatchObject([{ correo: "fallo" }]);
  const r = await resumen(db, 7, T);
  expect(r.entidades.map((e) => [e.id, e.casos, e.correos])).toEqual([["energia", 1, 0], ["imas", 1, 0], ["municipalidad", 1, 0]]);
  expect(r.ultimos).toHaveLength(3);
});

test("de fábrica no manda nada", async () => {
  await tres("agua");
  expect(await avisarEntidades(db, (await estado(db, T)).reportes, T)).toMatchObject([{ correo: "apagado" }]);
});

test("las métricas cuentan avisos y resueltos aunque el reporte ya no exista", async () => {
  const { id } = await reportar(db, p(1), "bache", VILLA_ALTA, T);
  await reportar(db, p(2), "luz", VILLA_ALTA, T);
  await votar(db, p(3), [id], "no", T + HORA);
  await votar(db, p(4), [id], "no", T + 2 * HORA);
  await estado(db, T + 20 * DIA); // se borran los vencidos
  const r = await resumen(db, 30, T + 20 * DIA);
  expect(r).toMatchObject({ avisos: 2, resueltos: 1, tardo: 2 * HORA, barrios: [{ id: "villa-alta", n: 2 }] });
  expect(r.barras).toHaveLength(30);
  expect(r.barras.find((b) => b.desde === diaDe(T))?.n).toBe(2);
  expect((await resumen(db, 7, T + 20 * DIA)).avisos).toBe(0);
  const largo = await resumen(db, 90, T + 20 * DIA);
  expect(largo.barras.reduce((s, b) => s + b.n, 0)).toBe(2);
});

test("sacar lo propio enseguida lo descuenta; más tarde cuenta como resuelto", async () => {
  const a = await reportar(db, p(1), "luz", VILLA_ALTA, T);
  await votar(db, p(1), [a.id], "no", T + MIN);
  expect(await resumen(db, 7, T + HORA)).toMatchObject({ avisos: 0, resueltos: 0 });
  const b = await reportar(db, p(1), "luz", VILLA_ALTA, T + HORA);
  await votar(db, p(1), [b.id], "no", T + 2 * HORA);
  expect(await resumen(db, 7, T + 3 * HORA)).toMatchObject({ avisos: 1, resueltos: 1 });
});

test("las calles trazadas a mano se pueden tocar", () => {
  for (const c of trazadas) {
    const i = 2 * Math.floor((c.length / 2 - 1) / 2);
    const medio = { lat: (c[i] + c[i + 2]) / 2, lng: (c[i + 1] + c[i + 3]) / 2 };
    expect(cuadraDe(medio, 5)?.puntos.length).toBeGreaterThan(2);
  }
});

test("el correo dice que no es oficial y suma lo que esté configurado", () => {
  const caso = { entidad: "imas", tipo: "agua", barrio: null, donde: "Barrio Belén", punto: null, vecinos: 4, desde: T } as const;
  expect(redactar(caso).texto).toContain("No es oficial");
  expect(redactar(caso, "https://x.test", "hola@x.test").texto).toMatch(/x\.test\/metricas[\s\S]*hola@x\.test/);
});
