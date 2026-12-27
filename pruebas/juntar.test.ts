import { beforeEach, expect, test } from "vitest";
import { cruzar, crucesDesde, entrarFila, estado, reportar, votar } from "@/lib/acciones";
import { memoria, type Almacen } from "@/lib/almacen";
import { idDe, sembrar } from "@/lib/demo";
import { borrar, comentar, cuentasForo, elegirApodo, leer, listar, publicar, resolver, yo, type Usuario } from "@/lib/foro";
import { conPrefijo, juntar } from "@/lib/juntar";
import { resumen } from "@/lib/metricas";
import { refComentario, refPost } from "@/lib/temas";
import { DIA, HORA, MIN } from "@/lib/tipos";

const T = Date.now();
const mateo: Usuario = { id: "u-admin", admin: true };
const nadie: Usuario = { id: "u-otro", admin: false };
const persona = (n: number) => ({ dispositivo: `d-${n}`, red: `r-${n}` });
const post = { tema: "mascotas" as const, clase: "perdida", titulo: "Se perdió mi gata gris", texto: "Es mansa y tiene collar.", anonimo: true };

let prueba: Almacen, guardado: Almacen, db: Almacen;
beforeEach(async () => {
  prueba = memoria();
  guardado = memoria();
  await sembrar(prueba, T, true);
  db = juntar(prueba, conPrefijo(guardado, "prueba:"));
});

test("sin que nadie toque nada se ve igual que los datos de prueba", async () => {
  expect(await estado(db, T)).toEqual(await estado(prueba, T));
  expect(await listar(db, null)).toEqual(await listar(prueba, null));
  expect(await resumen(db, 30, T)).toEqual(await resumen(prueba, 30, T));
});

test("lo que se publica sale entre lo demás, por fecha y sin repetir al pasar de página", async () => {
  const antes = (await cuentasForo(db, 0)).publicaciones;
  const nueva = await publicar(db, mateo, post, T);
  const vieja = await publicar(db, mateo, { ...post, titulo: "De hace unos días" }, T - 30 * HORA);
  const paginas = [];
  for (let desde: number | null = 0; desde !== null; ) {
    const p = await listar(db, null, desde);
    paginas.push(...p.posts);
    desde = p.sigue;
  }
  expect(paginas).toHaveLength(antes + 2);
  expect(new Set(paginas.map((p) => p.id)).size).toBe(antes + 2);
  expect(paginas[0].id).toBe(nueva.id);
  expect(paginas.map((p) => p.creado)).toEqual(paginas.map((p) => p.creado).sort((a, b) => b - a));
  expect(paginas.findIndex((p) => p.id === vieja.id)).toBeGreaterThan(1);
  expect((await listar(db, "mascotas", 0, "perdida")).posts[0].id).toBe(nueva.id);
  // Los datos de prueba no se tocaron, y lo guardado queda con otro nombre
  expect((await cuentasForo(prueba, 0)).publicaciones).toBe(antes);
  expect(await guardado.lrange("foro:ids", 0, 9)).toEqual([]);
  expect(await guardado.lrange("prueba:foro:ids", 0, 9)).toHaveLength(2);
});

test("se responde, se marca y se borra una publicación de prueba", async () => {
  const id = idDe("post:0");
  const { comentarios } = await leer(db, id);
  const c = await comentar(db, nadie, { post: id, texto: "La vi en la plaza", anonimo: true }, T);
  expect((await leer(db, id)).comentarios.map((x) => x.id)).toEqual([...comentarios.map((x) => x.id), c.id]);
  expect((await listar(db, null)).posts.find((p) => p.id === id)!.comentarios).toBe(comentarios.length + 1);
  await borrar(db, nadie, refComentario(id, c.id));
  expect((await listar(db, null)).posts.find((p) => p.id === id)!.comentarios).toBe(comentarios.length);
  await resolver(db, mateo, id, true);
  expect((await leer(db, id)).post.resuelto).toBe(true);
  await borrar(db, mateo, refPost(id));
  await expect(leer(db, id)).rejects.toThrow("no está");
  expect((await listar(db, null)).posts.some((p) => p.id === id)).toBe(false);
  expect((await leer(prueba, id)).post.id).toBe(id);
});

test("no se puede usar el apodo de otro, y el propio queda", async () => {
  await expect(elegirApodo(db, mateo, "Marce")).rejects.toThrow("ya está en uso");
  await elegirApodo(db, mateo, "Mateo");
  expect((await yo(db, mateo)).apodo).toBe("Mateo");
});

test("un aviso suma en el mapa y en las métricas", async () => {
  const antes = await resumen(db, 7, T);
  const lugar = { lat: -25.6089, lng: -54.5775 };
  const { id } = await reportar(db, persona(1), "arbol", lugar, T);
  expect((await estado(db, T)).reportes.some((r) => r.id === id)).toBe(true);
  expect((await resumen(db, 7, T)).avisos).toBe(antes.avisos + 1);
  await votar(db, persona(1), [id], "no", T + 20 * MIN);
  expect((await estado(db, T + 20 * MIN)).reportes.some((r) => r.id === id)).toBe(false);
  expect((await resumen(db, 7, T + 20 * MIN)).resueltos).toBe(antes.resueltos + 1);
});

test("votar un aviso de prueba cuenta; si dicen que ya no está se va, y al otro día vuelve", async () => {
  const de = async (t: number) => (await estado(db, t)).reportes.find((r) => r.tipo === "accidente");
  const a = (await de(T))!;
  await votar(db, persona(1), [a.id], "si", T);
  expect((await de(T))!.confirmaciones).toBe(a.confirmaciones + 1);
  // Confirmarlo no lo hace desaparecer antes: se sigue renovando
  await sembrar(prueba, T + 5 * MIN, false);
  expect((await de(T + 5 * MIN))!.confirmaciones).toBe(a.confirmaciones + 1);
  for (const n of [2, 3, 4, 5]) if (await de(T + 5 * MIN)) await votar(db, persona(n), [a.id], "no", T + 5 * MIN);
  expect(await de(T + 5 * MIN)).toBeUndefined();
  await sembrar(prueba, T + DIA, false);
  expect(await de(T + DIA)).toBeDefined();
  expect((await estado(db, T + DIA)).reportes).toHaveLength((await estado(prueba, T + DIA)).reportes.length);
});

test("quien cruza el puente entra en la misma cuenta", async () => {
  const antes = (await estado(db, T)).puente.ida;
  await entrarFila(db, persona(1), "ida", T - 25 * MIN);
  await cruzar(db, persona(1), T);
  const luego = (await estado(db, T)).puente.ida;
  expect(luego.cruces).toBe(antes.cruces + 1);
  expect(luego.ultimo).toEqual({ cuando: T, tardo: 25 });
  await sembrar(prueba, T + 40 * MIN, false);
  // Al rato el último vuelve a ser otro: van ordenados por hora
  expect((await estado(db, T + 40 * MIN)).puente.ida.ultimo!.cuando).toBeGreaterThan(T);
  const todos = await crucesDesde(db, 0);
  expect(todos.map((c) => c.cruzo)).toEqual(todos.map((c) => c.cruzo).sort((a, b) => b - a));
});
