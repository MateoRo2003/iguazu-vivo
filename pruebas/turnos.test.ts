import { expect, it } from "vitest";
import { memoria } from "@/lib/almacen";
import { buscar } from "@/lib/buscar";
import { cargarTurnos, turnosCargados } from "@/lib/cargar-turnos";
import { lugarPorId } from "@/lib/lugares";
import { completar, DE_BASE, diaCorto, diasDe, FARMACIAS, farmaciaEn, hastaCuando, LISTA_FARMACIAS, mesSiguiente, SIEMPRE_ABIERTA, turnosDesde, type Farmacia, type Mes } from "@/lib/turnos";

const t = (x: string) => Date.parse(`${x}-03:00`);
const ahora = t("2026-12-26T22:00:00");
const de = (cuando: string) => {
  const x = turnosDesde(DE_BASE, t(cuando))[0];
  return x && x.desde <= t(cuando) ? FARMACIAS[x.farmacia].nombre : null;
};
const admin = { id: "a", admin: true } as never;
const vecino = { id: "b", admin: false } as never;

it("coincide con el cronograma publicado", () => {
  const publicado = { 1: "Farmas", 8: "Giofarma I", 12: "Del Monte", 13: "Farmas", 24: "Del Monte", 25: "Farmas", 26: "Yvoty", 27: "Ecosalud", 28: "Santa Catalina", 29: "Macrofarma I", 30: "Giofarma II", 31: "Macrofarma II" };
  for (const [d, n] of Object.entries(publicado)) expect(de(`2026-12-${d.padStart(2, "0")}T12:00:00`), d).toBe(n);
  expect([1, 2, 3].map((d) => de(`2027-01-0${d}T12:00:00`))).toEqual(["Giofarma I", "RYS", "Macrofarma III"]);
});

it("cambia a las 8 de la mañana, también de un mes a otro", () => {
  expect(de("2026-12-27T07:59:59")).toBe("Yvoty");
  expect(de("2026-12-27T08:00:00")).toBe("Ecosalud");
  expect(de("2027-01-01T03:00:00")).toBe("Macrofarma II");
  expect(de("2027-01-01T08:00:00")).toBe("Giofarma I");
  const [hoy] = turnosDesde(DE_BASE, ahora);
  expect(hastaCuando(hoy, ahora)).toBe("hasta mañana a las 8");
  expect(hastaCuando(hoy, t("2026-12-27T03:00:00"))).toBe("hasta hoy a las 8 de la mañana");
});

it("si el día no está cargado no inventa", () => {
  expect(de("2027-01-04T07:00:00")).toBe("Macrofarma III");
  expect(de("2027-01-04T08:00:00")).toBeNull();
  expect(turnosDesde(DE_BASE, t("2027-01-04T12:00:00"))).toEqual([]);
  expect(turnosDesde({ "2027-01": [null, "rys"] }, t("2027-01-01T12:00:00")).map((x) => x.dia)).toEqual(["2027-01-02"]);
});

it("cada farmacia tiene su punto en el mapa", () => {
  for (const f of [...Object.values<Farmacia>(FARMACIAS), SIEMPRE_ABIERTA]) {
    expect(lugarPorId(f.sitio)?.grupo, f.nombre).toBe("farmacias");
    expect(farmaciaEn(f.sitio)).toBe(f);
    if (f.tel) expect(f.tel).toMatch(/^3757 \d\d-\d{4}$/);
  }
  expect(new Set(LISTA_FARMACIAS.map((id) => FARMACIAS[id].sitio)).size).toBe(12);
});

it("completar respeta lo elegido y sigue el orden", () => {
  expect(completar([null, "del-monte"], 4)).toEqual([null, "del-monte", "farmas", "yvoty"]);
  expect(completar(["rys", null, "farmas"], 4)).toEqual(["rys", "macro-3", "farmas", "yvoty"]);
  expect([diasDe("2027-02"), diasDe("2028-02"), diasDe("2026-12")]).toEqual([28, 29, 31]);
  expect([mesSiguiente("2026-12"), mesSiguiente("2027-01")]).toEqual(["2027-01", "2027-02"]);
  expect(diaCorto("2026-12-27")).toBe("dom 27");
});

it("lo que carga quien administra reemplaza al mes, y lo viejo se borra", async () => {
  const db = memoria();
  const enero: Mes = completar(["giofarma-1"], 31);
  await db.hset("turnos", "2026-10", ["rys"]);
  await db.hset("turnos", "2026-12", completar(["rys"], 31));
  await cargarTurnos(db, admin, "2027-01", enero, ahora);
  expect((await turnosCargados(db))["2027-01"]).toEqual(enero);
  expect(Object.keys(await db.hgetall("turnos")).sort()).toEqual(["2026-12", "2027-01"]);
  // El 1 de enero a la madrugada todavía hace falta diciembre
  await cargarTurnos(db, admin, "2027-01", enero, t("2027-01-01T03:00:00"));
  expect(Object.keys(await db.hgetall("turnos"))).toHaveLength(2);
});

it("no deja cargar a cualquiera, ni otro mes, ni días de más", async () => {
  const db = memoria();
  await expect(cargarTurnos(db, vecino, "2027-01", completar(["rys"], 31), ahora)).rejects.toThrow("permiso");
  await expect(cargarTurnos(db, admin, "2027-02", completar(["rys"], 28), ahora)).rejects.toThrow("este mes");
  await expect(cargarTurnos(db, admin, "2027-01", completar(["rys"], 30), ahora)).rejects.toThrow("días");
  expect(await db.hgetall("turnos")).toEqual({});
});

it("se encuentra desde el buscador", () => {
  for (const q of ["farmacia", "farmacia de turno", "farmacias de guardia", "turno"]) expect(buscar(q).resultados[0]?.tipo, q).toBe("turno");
  expect(buscar("yboty").resultados[0]).toMatchObject({ tipo: "sitio", nombre: "Farmacia Yvoty" });
});
