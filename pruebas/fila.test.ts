import { expect, test } from "vitest";
import { cruzar, entrarFila, estado, marcarCola, reportar, votar } from "@/lib/acciones";
import { memoria } from "@/lib/almacen";
import { LARGO, metrosDe, noPuedeCruzar, noPuedeEntrar, tramo } from "@/lib/fila";
import { distancia } from "@/lib/geo";
import { resumir } from "@/lib/puente";
import { avisos, leQueda, porIrse } from "@/lib/reportes";
import { largo } from "@/lib/textos";
import { HORA, MIN } from "@/lib/tipos";

const T = 1_800_000_000_000;
const p = (n: number) => ({ dispositivo: `d${n}`, red: `r${n}` });
const cruce = (hace: number, tardo: number, metros?: number) => ({ sentido: "ida" as const, cruzo: T - hace * MIN, entro: T - (hace + tardo) * MIN, ...(metros && { metros }) });

test("el tramo mide lo que dice y su final vuelve a dar los mismos metros", () => {
  for (const s of ["ida", "vuelta"] as const) {
    expect(LARGO[s]).toBeGreaterThan(3000);
    for (const m of [60, 400, 1300, 2500]) {
      const l = tramo(s, m).map(([lat, lng]) => ({ lat, lng }));
      expect(l.slice(1).reduce((x, q, i) => x + distancia(l[i], q), 0)).toBeCloseTo(m, 0);
      expect(Math.abs(metrosDe(s, l.at(-1)!)! - m)).toBeLessThan(3);
    }
  }
});

test("la ida va para el sur y la vuelta para el norte", () => {
  expect(tramo("ida", 1000).at(-1)![0]).toBeLessThan(-25.605);
  expect(tramo("vuelta", 1000).at(-1)![0]).toBeGreaterThan(-25.595);
});

test("lejos de la ruta no hay metros", () => {
  expect(metrosDe("ida", { lat: -25.6, lng: -54.58 })).toBeNull();
  expect(metrosDe("ida", { lat: -25.59, lng: -54.5607 })).toBeNull(); // en el puente, pero para el otro lado
});

test("sin marcas se calcula con los minutos, y el color sigue a la demora", () => {
  expect(resumir("ida", [cruce(2, 15)], [], T).cola).toEqual({ metros: 300, marcada: false, nivel: "poca" });
  expect(resumir("ida", [cruce(2, 40)], [], T).cola).toMatchObject({ metros: 800, nivel: "media" });
  expect(resumir("ida", [cruce(2, 90)], [], T).cola).toMatchObject({ metros: 1800, nivel: "mucha" });
  expect(resumir("ida", [cruce(2, 230)], [], T).cola!.metros).toBe(LARGO.ida);
});

test("mandan las marcas recientes, y una equivocada no la mueve", () => {
  const f = (hace: number, metros?: number) => ({ sentido: "ida" as const, entro: T - hace * MIN, metros });
  expect(resumir("ida", [cruce(20, 30)], [f(3, 700), f(6, 720), f(9, 3000)], T).cola).toMatchObject({ metros: 720, marcada: true });
  expect(resumir("ida", [cruce(20, 60)], [f(25, 700)], T).cola).toMatchObject({ metros: 1200, marcada: false });
});

test("con cruces marcados aprende cuántos metros avanza por minuto", () => {
  expect(resumir("ida", [cruce(2, 30, 900), cruce(5, 30, 900)], [], T).cola).toMatchObject({ metros: 900, marcada: false });
});

test("solo marca quien está en la fila y recién entró, y queda en el cruce", async () => {
  const db = memoria();
  await expect(marcarCola(db, p(1), 500, T)).rejects.toThrow("No figurás");
  await entrarFila(db, p(1), "vuelta", T);
  await expect(marcarCola(db, p(1), 9000, T)).rejects.toThrow("fuera");
  await marcarCola(db, p(1), 500, T + MIN);
  expect((await estado(db, T + 2 * MIN)).puente.vuelta.cola).toMatchObject({ metros: 500, marcada: true });
  await expect(marcarCola(db, p(1), 300, T + 11 * MIN)).rejects.toThrow("Ya avanzaste");
  await cruzar(db, p(1), T + 25 * MIN);
  expect(await db.lrange("puente:cruces", 0, 1)).toMatchObject([{ metros: 500 }]);
});

test("un accidente no queda más de 3 horas aunque lo sigan confirmando", async () => {
  const db = memoria();
  const lugar = { lat: -25.6069, lng: -54.5795 };
  const { id } = await reportar(db, p(0), "accidente", lugar, T);
  for (let i = 1; i <= 6; i++) await votar(db, p(i), [id], "si", T + i * 28 * MIN);
  const [r] = (await estado(db, T + 170 * MIN)).reportes;
  expect(r.vence).toBe(T + 3 * HORA);
  expect((await estado(db, T + 3 * HORA)).reportes).toHaveLength(0);
  expect((await reportar(db, p(8), "accidente", lugar, T + 3 * HORA + MIN)).que).toBe("nuevo");
});

test("se apaga cuando le queda menos de un tercio", async () => {
  const db = memoria();
  await reportar(db, p(0), "accidente", { lat: -25.6069, lng: -54.5795 }, T);
  const [a] = avisos((await estado(db, T)).reportes);
  expect(leQueda(a, T)).toBe(HORA);
  expect([porIrse(a, T + 39 * MIN), porIrse(a, T + 41 * MIN)]).toEqual([false, true]);
});

test("largo", () => expect([20, 420, 980, 1340].map(largo)).toEqual(["50 m", "400 m", "1 km", "1,3 km"]));

test("solo se suma quien está en la ruta de su lado", () => {
  const [rn12, brasil] = [tramo("ida", 900), tramo("vuelta", 2500)].map((l) => ({ lat: l.at(-1)![0], lng: l.at(-1)![1] }));
  expect(noPuedeEntrar("ida", rn12)).toBeNull();
  expect(noPuedeEntrar("vuelta", brasil)).toBeNull();
  expect(noPuedeEntrar("vuelta", rn12)).toContain("No parece");
  expect(noPuedeEntrar("ida", { lat: -25.598, lng: -54.578 })).toContain("No parece"); // el centro
});

test("“Ya crucé” recién vale pasada la Aduana y cerca", () => {
  const enRuta = (s: "ida" | "vuelta", m: number) => { const [lat, lng] = tramo(s, m).at(-1)!; return { lat, lng }; };
  expect(noPuedeCruzar("ida", enRuta("ida", 800))).toContain("Todavía");
  expect(noPuedeCruzar("vuelta", enRuta("vuelta", 800))).toContain("Todavía");
  expect(noPuedeCruzar("vuelta", enRuta("vuelta", 2300))).toContain("Todavía");
  // Pasó: el que va ya está en el puente o en Foz, y el que vuelve, en la ruta 12 o en el centro
  for (const m of [500, 1500, 2300]) expect(noPuedeCruzar("ida", enRuta("vuelta", m))).toBeNull();
  for (const m of [100, 900]) expect(noPuedeCruzar("vuelta", enRuta("ida", m))).toBeNull();
  expect(noPuedeCruzar("vuelta", { lat: -25.598, lng: -54.578 })).toBeNull();
  expect(noPuedeCruzar("ida", { lat: -25.5163, lng: -54.5854 })).toContain("lejos");
});

test("una sola persona no alcanza para darla por segura", async () => {
  const db = memoria();
  await entrarFila(db, p(1), "ida", T);
  await marcarCola(db, p(1), 900, T);
  expect((await estado(db, T + MIN)).puente.ida).toMatchObject({ confirmado: false, cola: { metros: 900 } });
  await cruzar(db, p(1), T + 30 * MIN);
  // El mismo teléfono no puede confirmarse solo volviendo a entrar, pero sí ir para el otro lado
  await expect(entrarFila(db, p(1), "ida", T + 31 * MIN)).rejects.toThrow("una vez por hora");
  await entrarFila(db, p(1), "vuelta", T + 31 * MIN);
  expect((await estado(db, T + 32 * MIN)).puente.ida).toMatchObject({ minutos: 30, confirmado: false });
  await entrarFila(db, p(2), "ida", T + 32 * MIN);
  expect((await estado(db, T + 33 * MIN)).puente.ida.confirmado).toBe(true);
});
