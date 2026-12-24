import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { memoria, type Almacen } from "@/lib/almacen";
import { SALIDAS, type Correo, type Salidas } from "@/lib/avisar";
import { resumen } from "@/lib/metricas";
import { mandarReclamo } from "@/lib/reclamar";
import { aQuien, ASUNTOS, escribirReclamo, LISTA_ASUNTOS, type Reclamo } from "@/lib/reclamos";

const T = Date.UTC(2026, 11, 24, 15);
const p = (n: number, red = n) => ({ dispositivo: `d${n}`, red: `r${red}` });
const BACHE = { asunto: "bache", donde: "Av. Prueba y Test", detalle: "Hay un pozo enorme.", nombre: "Vecina de Prueba", correo: "vecina@prueba.test", punto: { lat: -25.6089, lng: -54.5775 } } satisfies Reclamo;

let db: Almacen;
let salieron: Correo[];
let salidas: Salidas;
beforeEach(() => {
  db = memoria();
  salieron = [];
  salidas = { ...SALIDAS, activo: true, enviar: async (c) => void salieron.push(c) };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("cada problema va al correo de su área", () => {
  const correo = (a: string) => ASUNTOS.get(a)?.correo;
  expect(correo("bache")).toBe("obrasyserviciospublicos@iguazu.gob.ar");
  expect(correo("semaforo")).toBe("transito@iguazu.gob.ar");
  expect(correo("ambiente")).toBe("medioambiente@iguazu.gob.ar");
  expect(correo("otro")).toBe("mesaentrada@iguazu.gob.ar");
  expect(correo("agua")).toBe("imas.secretariageneral@gmail.com");
  expect(correo("luz")).toBeUndefined();
  expect(LISTA_ASUNTOS).not.toContain("accidente");
  expect(aQuien(ASUNTOS.get("semaforo")!)).toBe("a la Municipalidad (Dirección de Tránsito)");
});

test("lo manda al área, la respuesta le llega a la persona y no se guardan sus datos", async () => {
  const { numero } = await mandarReclamo(db, p(1), BACHE, T, salidas);
  expect(numero).toBe("IV-1");
  expect(salieron).toHaveLength(1);
  expect(salieron[0]).toMatchObject({ para: ["obrasyserviciospublicos@iguazu.gob.ar"], responder: "vecina@prueba.test", asunto: "Reclamo IV-1: Bache en Av. Prueba y Test" });
  expect(salieron[0].texto).toMatch(/Hay un pozo enorme[\s\S]*Vecina de Prueba[\s\S]*no oficial/);
  const r = await resumen(db, 7, T);
  expect(r.entidades.find((e) => e.id === "municipalidad")?.correos).toBe(1);
  expect(JSON.stringify([r, await db.hgetall("contadores"), await db.hgetall("metricas:2026-12")])).not.toMatch(/Vecina|vecina@|pozo/);
});

test("apagado, sin correo o fuera de Iguazú no sale nada", async () => {
  await expect(mandarReclamo(db, p(1), BACHE, T, { ...salidas, activo: false })).rejects.toThrow("no se puede mandar");
  await expect(mandarReclamo(db, p(1), { ...BACHE, asunto: "luz" }, T, salidas)).rejects.toThrow("no se puede mandar");
  await expect(mandarReclamo(db, p(1), { ...BACHE, punto: { lat: -34.6, lng: -58.4 } }, T, salidas)).rejects.toThrow("fuera de Puerto Iguazú");
  await expect(mandarReclamo(db, p(1), BACHE, T)).rejects.toThrow("no se puede mandar"); // de fábrica está apagado
  expect(salieron).toHaveLength(0);
});

test("hay topes por persona, por red y por entidad", async () => {
  for (let i = 0; i < 3; i++) await mandarReclamo(db, p(1), BACHE, T, salidas);
  await expect(mandarReclamo(db, p(1), BACHE, T, salidas)).rejects.toThrow("hasta 3");
  for (let i = 10; i < 25; i++) await mandarReclamo(db, p(i, 99), BACHE, T, salidas);
  await expect(mandarReclamo(db, p(30, 99), BACHE, T, salidas)).rejects.toThrow("hasta 3");
  for (let i = 100; i < 122; i++) await mandarReclamo(db, p(i), BACHE, T, salidas);
  await expect(mandarReclamo(db, p(200), BACHE, T, salidas)).rejects.toThrow("muchos reclamos");
  expect(salieron).toHaveLength(40);
});

test("si el correo falla, avisa y no se cuenta", async () => {
  await expect(mandarReclamo(db, p(1), BACHE, T, { ...salidas, enviar: () => Promise.reject(new Error("caído")) })).rejects.toThrow("No pudimos mandar");
  expect((await resumen(db, 7, T)).entidades.every((e) => e.correos === 0)).toBe(true);
});

test("el que manda la persona no lleva la firma de la página", () => {
  const { asunto, texto } = escribirReclamo({ ...BACHE, telefono: "543757000000" });
  expect(asunto).toBe("Reclamo: Bache en Av. Prueba y Test");
  expect(texto).toContain("Teléfono: 3757 00-0000");
  expect(texto).not.toContain("no oficial");
});

test("sale del dominio de la página y la respuesta va a quien reclamó", async () => {
  vi.stubEnv("AVISOS_DESDE", "Iguazú Vivo <avisos@prueba.test>");
  vi.stubEnv("RESEND_API_KEY", "clave-de-prueba");
  vi.stubEnv("CORREO_PRUEBA", "yo@prueba.test");
  const pedido = vi.fn<typeof fetch>(async () => new Response("{}"));
  vi.stubGlobal("fetch", pedido);
  await mandarReclamo(db, p(1), BACHE, T, { ...SALIDAS, activo: true });
  expect(pedido).toHaveBeenCalledTimes(1);
  expect(JSON.parse(pedido.mock.calls[0][1]!.body as string)).toMatchObject({ from: "Iguazú Vivo <avisos@prueba.test>", to: ["yo@prueba.test"], reply_to: "vecina@prueba.test" });
});
