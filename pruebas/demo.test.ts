import { beforeAll, expect, test } from "vitest";
import { FORO_DEMO } from "@/datos/foro-demo";
import { crucesDesde, estado, reportar } from "@/lib/acciones";
import { memoria, type Almacen } from "@/lib/almacen";
import { avisarEntidades } from "@/lib/avisar";
import { idDe, llenarSolo, sembrar } from "@/lib/demo";
import { cola, cuentasForo, leer, listar, listarMapa, verFoto } from "@/lib/foro";
import { horaDe, resumen } from "@/lib/metricas";
import { historial } from "@/lib/puente";
import { avisos } from "@/lib/reportes";
import { DIA, LISTA_TIPOS, MIN } from "@/lib/tipos";

const T = Date.now();
let db: Almacen;
beforeAll(async () => {
  db = memoria();
  await sembrar(db, T, true);
});

test("el mapa tiene de todo, y los cortes grandes pintan el barrio entero", async () => {
  const { reportes } = await estado(db, T);
  expect(new Set(reportes.map((r) => r.tipo))).toEqual(new Set(LISTA_TIPOS));
  expect(avisos(reportes).filter((a) => a.zona).map((a) => a.zona).sort()).toEqual(["2000-hectareas", "primavera", "villa-alta"]);
  expect(reportes.filter((r) => !["luz", "agua"].includes(r.tipo) && !r.lugar)).toEqual([]);
});

test("el puente tiene tiempos y gente en la fila en los dos sentidos", async () => {
  const { puente } = await estado(db, T);
  for (const s of [puente.ida, puente.vuelta]) {
    expect(s.minutos).toBeGreaterThan(5);
    expect(s.enFila).toBeGreaterThan(3);
  }
  expect(historial("ida", await crucesDesde(db, T - 90 * DIA), horaDe).franjas.every((f) => f.minutos !== null)).toBe(true);
});

test("el foro se ve completo y nada queda en revisión", async () => {
  const { posts } = await listar(db, null);
  expect(posts[0].creado).toBeGreaterThan(posts[19].creado);
  expect((await cola(db, { id: "x", admin: true })).cola).toEqual([]);
  expect((await cuentasForo(db, T - 90 * DIA)).publicaciones).toBe(FORO_DEMO.length);
  expect((await listarMapa(db, T)).posts.length).toBeGreaterThan(15);
  const { post, comentarios, telefono } = await leer(db, idDe("post:0"));
  expect(comentarios.every((c, i) => c.creado >= (comentarios[i - 1]?.creado ?? post.creado) && c.creado <= T)).toBe(true);
  expect(telefono).toBeNull();
  expect((await verFoto(db, post.id, "mini", null)).datos.length).toBeGreaterThan(100);
});

test("las métricas cierran: menos resueltos que avisos, y ningún correo mandado", async () => {
  for (const dias of [7, 30, 90] as const) {
    const r = await resumen(db, dias, T);
    expect(r.avisos).toBeGreaterThan(r.resueltos);
    expect(r.antes!.avisos).toBeGreaterThan(0);
    expect(r.visitas.total).toBeGreaterThan(r.avisos);
    expect(r.entidades.every((e) => e.correos === 0 && e.casos > 0 && e.casos < e.avisos)).toBe(true);
    expect(r.ultimos.length).toBeGreaterThan(20);
  }
});

test("si alguien toca algo no se anotan de nuevo los casos, y al ponerse al día queda lo suyo", async () => {
  const propio = await reportar(db, { dispositivo: "yo", red: "r" }, "bache", { lat: -25.6089, lng: -54.5775 }, T);
  expect(await avisarEntidades(db, (await estado(db, T)).reportes, T)).toEqual([]);
  const luego = T + 11 * MIN;
  await sembrar(db, luego, false);
  const { reportes } = await estado(db, luego);
  expect(reportes.some((r) => r.id === propio.id)).toBe(true);
  expect((await listar(db, null)).posts[0].id).toBe(idDe("post:1"));
});

test("dos servidores muestran lo mismo, y arranca rápido", async () => {
  const antes = performance.now();
  const [a, b] = [llenarSolo(memoria()), llenarSolo(memoria())];
  const ids = async (x: Almacen) => (await listar(x, null)).posts.map((p) => p.id);
  expect(await ids(a)).toEqual(await ids(b));
  expect(performance.now() - antes).toBeLessThan(6000);
});
