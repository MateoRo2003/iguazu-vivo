import { beforeEach, expect, test } from "vitest";
import { memoria, type Almacen } from "@/lib/almacen";
import { cuadraDe } from "@/lib/calles";
import { pideRevision } from "@/lib/filtro";
import { borrar, cola, comentar, denunciar, desbloquear, elegirApodo, leer, listar, listarMapa, lugarForo, moderar, publicar, resolver, yo, type Usuario } from "@/lib/foro";
import { refComentario, refPost, textoPublicacion } from "@/lib/temas";

const ana: Usuario = { id: "u-ana", admin: false };
const beto: Usuario = { id: "u-beto", admin: false };
const admin: Usuario = { id: "u-admin", admin: true };
const otro = (n: number): Usuario => ({ id: `u-${n}`, admin: false });
const post = { tema: "preguntas" as const, titulo: "¿Dónde arreglan bicis?", texto: "Busco un lugar por el centro.", anonimo: true };

let db: Almacen;
beforeEach(() => void (db = memoria()));

test("los dos primeros posts de una cuenta esperan revisión y el tercero sale solo", async () => {
  const a = await publicar(db, ana, post);
  expect(a.enRevision).toBe(true);
  expect((await listar(db, null)).posts).toHaveLength(0);
  await expect(leer(db, a.id)).rejects.toThrow("no está");
  await expect(leer(db, a.id, beto)).rejects.toThrow("no está");
  expect((await leer(db, a.id, ana)).post.titulo).toBe(post.titulo);
  expect(await yo(db, ana)).toMatchObject({ enRevision: [refPost(a.id)], cola: 0 });
  expect((await yo(db, admin)).cola).toBe(1);

  await moderar(db, admin, refPost(a.id), "aprobar");
  await moderar(db, admin, refPost((await publicar(db, ana, post)).id), "aprobar");
  expect((await publicar(db, ana, post)).enRevision).toBe(false);
  expect((await listar(db, null)).posts).toHaveLength(3);
  expect((await listar(db, "preguntas")).posts).toHaveLength(3);
  expect((await listar(db, "puente")).posts).toHaveLength(0);
});

test("sin cuenta se leen las publicaciones y sus respuestas", async () => {
  const { id } = await publicar(db, admin, post);
  await comentar(db, admin, { post: id, texto: "Una respuesta", anonimo: true });
  const { post: p, comentarios } = await leer(db, id, null);
  expect(p.titulo).toBe(post.titulo);
  expect(comentarios.map((c) => c.texto)).toEqual(["Una respuesta"]);
});

test("nunca se devuelve quién escribió", async () => {
  await elegirApodo(db, admin, "Tucán");
  const { id } = await publicar(db, admin, { ...post, anonimo: false });
  await comentar(db, beto, { post: id, texto: "En la avenida hay uno.", anonimo: true });
  const todo = JSON.stringify([await listar(db, null), await leer(db, id), await leer(db, id, ana), await cola(db, admin)]);
  expect(todo).not.toMatch(/u-admin|u-beto|"de"/);
  expect(todo).toContain("Tucán");
  expect((await listar(db, null)).posts[0].comentarios).toBe(1);
});

test("tres denuncias de cuentas distintas ocultan; lo aprobado no se vuelve a ocultar", async () => {
  const { id } = await publicar(db, admin, post);
  const { id: c } = await comentar(db, ana, { post: id, texto: "Hola", anonimo: true });
  const ref = refComentario(id, c);
  await expect(denunciar(db, ana, ref)).rejects.toThrow("algo tuyo");
  await denunciar(db, otro(1), ref);
  expect((await denunciar(db, otro(1), ref)).contada).toBe(false);
  await denunciar(db, otro(2), ref);
  expect((await leer(db, id)).comentarios).toHaveLength(1);
  await denunciar(db, otro(3), ref);
  expect((await leer(db, id)).comentarios).toHaveLength(0);
  expect((await listar(db, null)).posts[0].comentarios).toBe(0);
  expect((await cola(db, admin)).cola).toMatchObject([{ ref, motivo: "oculto", denuncias: 3 }]);

  await moderar(db, admin, ref, "aprobar");
  await denunciar(db, otro(4), ref);
  expect((await leer(db, id)).comentarios).toHaveLength(1);
  expect((await listar(db, null)).posts[0].comentarios).toBe(1);
});

test("bloquear borra y no deja escribir hasta desbloquear", async () => {
  const { id } = await publicar(db, ana, post);
  await expect(moderar(db, ana, refPost(id), "aprobar")).rejects.toThrow("permiso");
  await expect(cola(db, ana)).rejects.toThrow("permiso");
  await moderar(db, admin, refPost(id), "bloquear");
  await expect(leer(db, id, ana)).rejects.toThrow("no está");
  await expect(publicar(db, ana, post)).rejects.toThrow("bloqueada");
  const [b] = (await cola(db, admin)).bloqueados;
  await desbloquear(db, admin, b.id);
  await publicar(db, ana, post);
});

test("cada uno borra lo suyo y nada más", async () => {
  const { id } = await publicar(db, admin, post);
  const { id: c } = await comentar(db, ana, { post: id, texto: "Hola", anonimo: true });
  await expect(borrar(db, ana, refPost(id))).rejects.toThrow("escribiste vos");
  await borrar(db, ana, refComentario(id, c));
  expect((await listar(db, null)).posts[0].comentarios).toBe(0);
  await borrar(db, admin, refPost(id));
  expect((await listar(db, "preguntas")).posts).toHaveLength(0);
});

test("apodos: únicos, sin reservados, y hay que tener uno para firmar", async () => {
  await expect(publicar(db, ana, { ...post, anonimo: false })).rejects.toThrow("apodo");
  await elegirApodo(db, ana, "Yaguareté");
  await expect(elegirApodo(db, beto, "yaguareté")).rejects.toThrow("en uso");
  await expect(elegirApodo(db, beto, "Municipalidad")).rejects.toThrow("no se puede");
  await elegirApodo(db, ana, "Coatí");
  await elegirApodo(db, beto, "Yaguareté");
  expect((await yo(db, ana)).apodo).toBe("Coatí");
});

test("cinco posts por día", async () => {
  for (let i = 0; i < 5; i++) await publicar(db, admin, post);
  await expect(publicar(db, admin, post)).rejects.toThrow("máximo de 5");
});

test("el filtro manda a revisión datos personales e insultos, no texto común", () => {
  for (const t of ["llamame al 3757 45-1234", "DNI 30.123.456", "un auto AB123CD", "la moto A123BCD", "patente ABC 123", "escribí a pepe@mail.com", "es un LADRÓN", "sos un pelotudo"])
    expect(pideRevision(t), t).toBe(true);
  for (const t of ["El real está a $ 285", "cuesta $1.250.000 la moto", "Corte desde las 18:30 hasta las 20", "Fila de 40 min para cruzar", "La ruta 12 está cortada", "Entre 2025 y 2026 mejoró"])
    expect(pideRevision(t), t).toBe(false);
});

test("una publicación sobre una calle guarda la cuadra, no el punto exacto, y sale en el mapa", async () => {
  const en = { lat: -25.6035, lng: -54.5665 };
  const { id } = await publicar(db, admin, { ...post, en });
  await publicar(db, admin, post);
  const { posts } = await listarMapa(db);
  expect(posts.map((p) => p.id)).toEqual([id]);
  const { lugar } = posts[0];
  expect(lugar.nombre).toContain(lugar.calle);
  // Tocar otra parte de la misma cuadra da el mismo lugar
  expect(lugarForo(lugar)).toEqual(lugar);
  expect(cuadraDe(en)!.calle).toBe(lugar.calle);
  expect((await leer(db, id)).post.lugar).toEqual(lugar);
  expect(JSON.stringify(posts)).not.toMatch(/u-admin|"de"/);

  await borrar(db, admin, refPost(id));
  expect((await listarMapa(db)).posts).toHaveLength(0);
});

test("no sale en el mapa lo que espera revisión, ni se acepta un lugar fuera de Iguazú", async () => {
  const { id } = await publicar(db, ana, { ...post, en: { lat: -25.6035, lng: -54.5665 } });
  expect((await listarMapa(db)).posts).toHaveLength(0);
  expect((await cola(db, admin)).cola[0].lugar).toBeTruthy();
  await moderar(db, admin, refPost(id), "aprobar");
  expect((await listarMapa(db)).posts).toHaveLength(1);
  await expect(publicar(db, ana, { ...post, en: { lat: -25.54, lng: -54.58 } })).rejects.toThrow("fuera de Puerto Iguazú");
});

test("trabajo: el teléfono lo ve solo quien entró, y no sale en la lista ni si ya se cubrió", async () => {
  const d = { tema: "trabajo" as const, clase: "ofrezco", titulo: "Ayudante de cocina", texto: "De noche.", anonimo: true };
  await expect(publicar(db, admin, { ...d, clase: undefined })).rejects.toThrow("Falta elegir");
  await expect(publicar(db, admin, { ...d, telefono: "1234" })).rejects.toThrow("no parece completo");
  const { id, enRevision } = await publicar(db, admin, { ...d, telefono: "3757 15 123456" });
  expect(enRevision).toBe(false);
  expect(await leer(db, id)).toMatchObject({ telefono: null, post: { contacto: true } });
  expect((await leer(db, id, ana)).telefono).toBe("543757123456");
  expect(JSON.stringify([await listar(db, "trabajo"), await leer(db, id)])).not.toContain("123456");
  await resolver(db, admin, id, true);
  expect(await leer(db, id, ana)).toMatchObject({ telefono: null, post: { contacto: false, resuelto: true } });
  await borrar(db, admin, refPost(id));
  expect(await db.tomar(`foro:tel:${id}`)).toBeNull();
});

test("trabajo: el moderador ve el teléfono, y en otros temas no se guarda", async () => {
  await publicar(db, ana, { tema: "trabajo", clase: "oficio", titulo: "Plomero", texto: "Zona centro.", anonimo: true, telefono: "3757 123456" });
  expect((await cola(db, admin)).cola[0].telefono).toBe("543757123456");
  await expect(publicar(db, admin, { ...post, telefono: "3757 123456" })).rejects.toThrow();
});

test("el texto para compartir dice qué es, dónde y si ya se resolvió", () => {
  const p = { tema: "mascotas" as const, clase: "perdida", titulo: "Perrita marrón", lugar: lugarForo({ barrio: "villa-alta" }), resuelto: false };
  expect(textoPublicacion(p)).toBe("Mascota perdida en Puerto Iguazú: Perrita marrón\nDónde: Barrio Villa Alta\n¿Sabés algo? Contalo acá:");
  expect(textoPublicacion({ ...p, resuelto: true })).toBe("Ya apareció: Perrita marrón");
  expect(textoPublicacion({ ...p, tema: "preguntas", clase: null, lugar: null })).toBe("Perrita marrón");
});
