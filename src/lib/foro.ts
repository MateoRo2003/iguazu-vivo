// Foro: anónimo para los demás, no para el sistema. Ninguna función devuelve quién escribió.

import { Aviso } from "./aviso";
import type { Almacen } from "./almacen";
import { barrioDe, barrioPorId, centroDeBarrio, conBarrio } from "./barrios";
import { cuadraDe, enIguazu, medioDe, nombreCuadra } from "./calles";
import { pideRevision } from "./filtro";
import { preparar } from "./fotos";
import type { Punto } from "./geo";
import { normalizar } from "./telefono";
import { clasesDe, datosTema, refComentario, refPost, type Comentario, type EnCola, type EnMapa, type Hilo, type LugarForo, type Publicacion, type Ref, type Tema, type Yo } from "./temas";
import { mayuscula } from "./textos";
import { DIA } from "./tipos";

export interface Usuario {
  /** Huella del correo. El correo no se guarda. */
  id: string;
  admin: boolean;
}

type PostGuardado = Omit<Publicacion, "comentarios"> & { de: string };
/** Dónde: un punto tocado en el mapa, o un barrio entero. */
export type Donde = Punto | { barrio: string };
type ComentarioGuardado = Comentario & { de: string };
/** "aprobado": un moderador lo miró y no se vuelve a ocultar por denuncias. Sin estado: publicado. */
type Estado = "revision" | "oculto" | "aprobado";

export const POR_PAGINA = 20;
/** Las últimas publicaciones sobre una calle que se cargan en el mapa. */
export const EN_EL_MAPA = 150;
export const PARA_OCULTAR = 3;
const POSTS_POR_DIA = 5;
const COMENTARIOS_POR_DIA = 30;
/** Las fotos se borran solas; el texto queda. */
export const DIAS_FOTO = 180;
/** Los teléfonos de contacto también: después de un tiempo ya no sirven. */
export const DIAS_TELEFONO = 60;
/** Lo que tiene categoría (perdido, encontrado, trabajo) sale del mapa después de esto, aunque nadie avise que ya está. */
const DIAS_EN_MAPA = 45;
/** Los primeros posts de una cuenta nueva los aprueba un moderador. */
const POSTS_A_REVISAR = 2;

const K = {
  posts: "foro:posts",
  ids: "foro:ids",
  mapa: "foro:mapa",
  tema: (t: Tema, clase?: string | null) => `foro:tema:${t}${clase ? `:${clase}` : ""}`,
  foto: (post: string, n: number | "mini") => `foro:foto:${post}:${n}`,
  telefono: (post: string) => `foro:tel:${post}`,
  comentarios: (post: string) => `foro:c:${post}`,
  cantidad: "foro:cantidad",
  estados: "foro:estados",
  denuncias: "foro:denuncias",
  apodos: "foro:apodos",
  apodoDe: "foro:apodo-de",
  aprobados: "foro:aprobados",
  bloqueados: "foro:bloqueados",
  mios: (u: string) => `foro:mios:${u}`,
};

const seVe = (e: Estado | undefined) => !e || e === "aprobado";
const publico = ({ id, tema, clase, titulo, texto, autor, creado, lugar, fotos, resuelto, contacto }: PostGuardado, comentarios: number): Publicacion => ({
  id, tema, clase, titulo, texto, autor, creado, comentarios, lugar, resuelto,
  fotos: Date.now() - creado < DIAS_FOTO * DIA ? fotos : [],
  contacto: contacto && !resuelto && Date.now() - creado < DIAS_TELEFONO * DIA,
});

// ===== Leer =====

export async function listar(db: Almacen, tema: Tema | null, desde = 0, clase: string | null = null): Promise<{ posts: Publicacion[]; sigue: number | null }> {
  const ids = await db.lrange<string>(tema ? K.tema(tema, clase) : K.ids, desde, desde + POR_PAGINA - 1);
  return { posts: await visibles(db, ids), sigue: ids.length === POR_PAGINA ? desde + POR_PAGINA : null };
}

/** Las que hablan de una calle, para verlas en el mapa. */
export async function listarMapa(db: Almacen, ahora = Date.now()): Promise<{ posts: EnMapa[] }> {
  const posts = await visibles(db, await db.lrange<string>(K.mapa, 0, EN_EL_MAPA - 1));
  return {
    posts: posts.flatMap(({ id, tema, clase, titulo, creado, comentarios, lugar, resuelto }) =>
      lugar && !resuelto && !(clase && ahora - creado > DIAS_EN_MAPA * DIA) ? [{ id, tema, clase, titulo, creado, comentarios, lugar }] : [],
    ),
  };
}

async function visibles(db: Almacen, ids: string[]): Promise<Publicacion[]> {
  if (!ids.length) return [];
  const [posts, cantidades, estados] = await Promise.all([
    db.hmget<PostGuardado>(K.posts, ids),
    db.hmget<number>(K.cantidad, ids),
    db.hgetall<Estado>(K.estados),
  ]);
  return posts.flatMap((p, i) => (p && seVe(estados[refPost(p.id)]) ? [publico(p, cantidades[i] ?? 0)] : []));
}

/** `quien` ve además lo suyo que está en revisión, y un moderador ve todo. */
export async function leer(db: Almacen, id: string, quien: Usuario | null = null): Promise<Hilo> {
  const [post, comentarios, estados] = await Promise.all([
    db.hget<PostGuardado>(K.posts, id),
    db.hgetall<ComentarioGuardado>(K.comentarios(id)),
    db.hgetall<Estado>(K.estados),
  ]);
  const puede = (e: Estado | undefined, de: string) => seVe(e) || quien?.admin || quien?.id === de;
  if (!post || !puede(estados[refPost(id)], post.de)) throw new Aviso("Esa publicación no está o fue retirada.", 404);
  const respuestas = Object.values(comentarios)
    .filter((c) => puede(estados[refComentario(id, c.id)], c.de))
    .sort((a, b) => a.creado - b.creado)
    .map((c): Comentario => ({ id: c.id, texto: c.texto, autor: c.autor, creado: c.creado }));
  const visto = publico(post, respuestas.length);
  // El número no sale para quien no entró: así no lo junta cualquier programa que recorra la página
  return { post: visto, comentarios: respuestas, telefono: visto.contacto && quien ? await db.tomar(K.telefono(id)) : null };
}

/** Una foto en WebP. La ve quien puede ver la publicación. `publica`: la ve cualquiera. */
export async function verFoto(db: Almacen, id: string, n: number | "mini", quien: Usuario | null): Promise<{ datos: string; publica: boolean }> {
  const [post, estado] = await Promise.all([db.hget<PostGuardado>(K.posts, id), db.hget<Estado>(K.estados, refPost(id))]);
  const publica = seVe(estado ?? undefined);
  const datos = post && (publica || quien?.admin || quien?.id === post.de) ? await db.tomar(K.foto(id, n)) : null;
  if (!datos) throw new Aviso("Esa foto no está.", 404);
  return { datos, publica };
}

export async function yo(db: Almacen, u: Usuario | null): Promise<Yo> {
  if (!u) return { entro: false, admin: false, apodo: null, bloqueado: false, mios: [], enRevision: [], cola: 0 };
  const [apodo, bloqueado, mios, estados] = await Promise.all([
    db.hget<string>(K.apodoDe, u.id),
    db.hget(K.bloqueados, u.id),
    db.lrange<Ref>(K.mios(u.id), 0, 199),
    db.hgetall<Estado>(K.estados),
  ]);
  return {
    entro: true,
    admin: u.admin,
    apodo,
    bloqueado: Boolean(bloqueado),
    mios,
    enRevision: mios.filter((r) => estados[r] === "revision"),
    cola: u.admin ? Object.values(estados).filter((e) => !seVe(e)).length : 0,
  };
}

/** Cuánto se usó el foro. Cuenta solo lo que se ve publicado. */
export async function cuentasForo(db: Almacen, desde: number) {
  const posts = (await visibles(db, await db.lrange<string>(K.ids, 0, 499))).filter((p) => p.creado >= desde);
  const temas = new Map<Tema, number>();
  for (const p of posts) temas.set(p.tema, (temas.get(p.tema) ?? 0) + 1);
  return {
    publicaciones: posts.length,
    respuestas: posts.reduce((s, p) => s + p.comentarios, 0),
    /** Mascotas y objetos que ya aparecieron o volvieron con su dueño. */
    aparecieron: posts.filter((p) => p.resuelto && (p.tema === "mascotas" || p.tema === "objetos")).length,
    temas: [...temas].map(([tema, n]) => ({ tema, n })).sort((a, b) => b.n - a.n),
  };
}

// ===== Escribir =====

async function puedeEscribir(db: Almacen, u: Usuario, que: "posts" | "comentarios") {
  if (await db.hget(K.bloqueados, u.id)) throw new Aviso("Tu cuenta está bloqueada en el foro. Si creés que es un error, escribinos desde Contacto.", 403);
  const max = que === "posts" ? POSTS_POR_DIA : COMENTARIOS_POR_DIA;
  if ((await db.contar(`limite:foro:${que}:${u.id}`, DIA / 1000)) > max)
    throw new Aviso(`Llegaste al máximo de ${max} ${que === "posts" ? "publicaciones" : "comentarios"} por día.`, 429);
}

async function firma(db: Almacen, u: Usuario, anonimo: boolean): Promise<string> {
  if (anonimo) return "Anónimo";
  const apodo = await db.hget<string>(K.apodoDe, u.id);
  if (!apodo) throw new Aviso("Elegí un apodo o publicá como anónimo.");
  return apodo;
}

const RESERVADOS = /an[oó]nim|admin|moderador|municip|polic[ií]a|aduana|migracion|iguaz[uú] ?(en ?)?vivo/i;

export async function elegirApodo(db: Almacen, u: Usuario, apodo: string): Promise<{ apodo: string }> {
  if (await db.hget(K.bloqueados, u.id)) throw new Aviso("Tu cuenta está bloqueada en el foro.", 403);
  if (RESERVADOS.test(apodo) || pideRevision(apodo)) throw new Aviso("Ese apodo no se puede usar. Probá con otro.");
  const llave = apodo.toLocaleLowerCase("es");
  if (!(await db.hsetnx(K.apodos, llave, u.id)) && (await db.hget(K.apodos, llave)) !== u.id) throw new Aviso("Ese apodo ya está en uso.", 409);
  const anterior = (await db.hget<string>(K.apodoDe, u.id))?.toLocaleLowerCase("es");
  await db.hset(K.apodoDe, u.id, apodo);
  if (anterior && anterior !== llave) await db.hdel(K.apodos, anterior);
  return { apodo };
}

const redondo = (n: number) => Number(n.toFixed(5));

/** De un punto tocado a la cuadra. No se guarda el punto exacto: puede ser la puerta de alguien. */
export function lugarForo(p: Donde): LugarForo {
  if (!("lat" in p)) {
    const b = barrioPorId(p.barrio);
    if (!b) throw new Aviso("No encontramos ese barrio.");
    const c = centroDeBarrio(b);
    return { nombre: conBarrio(b), calle: null, barrio: b.id, lat: redondo(c.lat), lng: redondo(c.lng) };
  }
  if (!enIguazu(p)) throw new Aviso("Ese lugar queda fuera de Puerto Iguazú.");
  const cuadra = cuadraDe(p);
  const barrio = barrioDe(cuadra?.punto ?? p);
  const { lat, lng } = cuadra ? medioDe(cuadra) : p;
  return {
    nombre: mayuscula((cuadra && nombreCuadra(cuadra)) ?? (barrio ? conBarrio(barrio) : "Un lugar del mapa")),
    calle: cuadra?.calle ?? null,
    barrio: barrio?.id ?? null,
    lat: redondo(lat),
    lng: redondo(lng),
  };
}

export async function publicar(
  db: Almacen,
  u: Usuario,
  d: { tema: Tema; clase?: string; titulo: string; texto: string; anonimo: boolean; en?: Donde; fotos?: string[]; telefono?: string },
  ahora = Date.now(),
  id: string = crypto.randomUUID(),
): Promise<{ id: string; enRevision: boolean }> {
  const lugar = d.en ? lugarForo(d.en) : null;
  const clases = clasesDe(d.tema);
  const clase = clases ? (d.clase ?? "") : null;
  if (clases && !Object.hasOwn(clases, clase!)) throw new Aviso(`Falta elegir en “${datosTema(d.tema).pregunta}”.`);
  const telefono = datosTema(d.tema).telefono && d.telefono ? normalizar(d.telefono) : null;
  if (d.telefono && !telefono) throw new Aviso("Ese teléfono no parece completo. Escribilo con la característica, por ejemplo 3757 123456.");
  const autor = await firma(db, u, d.anonimo);
  await puedeEscribir(db, u, "posts");
  const nuevo = !u.admin && ((await db.hget<number>(K.aprobados, u.id)) ?? 0) < POSTS_A_REVISAR;
  const enRevision = nuevo || pideRevision(`${d.titulo}\n${d.texto}`);
  const fotos = await Promise.all((d.fotos ?? []).map(preparar));
  const post: PostGuardado = {
    id, tema: d.tema, clase, titulo: d.titulo, texto: d.texto, autor, creado: ahora, lugar, resuelto: false, contacto: Boolean(telefono), de: u.id,
    fotos: fotos.map(({ ancho, alto }) => ({ ancho, alto })),
  };
  // Si algo falla acá, las fotos sueltas no se ven y se borran solas
  const segundos = (DIAS_FOTO * DIA) / 1000;
  await Promise.all(fotos.map((f, i) => db.guardar(K.foto(id, i), f.grande, segundos)));
  if (fotos.length) await db.guardar(K.foto(id, "mini"), fotos[0].mini, segundos);
  if (telefono) await db.guardar(K.telefono(id), telefono, (DIAS_TELEFONO * DIA) / 1000);
  // Primero el estado: que nunca se vea ni un segundo algo que tenía que revisarse
  if (enRevision) await db.hset(K.estados, refPost(id), "revision" satisfies Estado);
  await db.hset(K.posts, id, post);
  await Promise.all([db.lpush(K.ids, id), db.lpush(K.tema(d.tema), id), clase && db.lpush(K.tema(d.tema, clase), id), db.lpush(K.mios(u.id), refPost(id)), lugar && db.lpush(K.mapa, id)]);
  return { id, enRevision };
}

export async function comentar(
  db: Almacen,
  u: Usuario,
  d: { post: string; texto: string; anonimo: boolean },
  ahora = Date.now(),
): Promise<{ id: string; enRevision: boolean }> {
  const autor = await firma(db, u, d.anonimo);
  await leer(db, d.post, u); // tiene que existir y estar visible
  await puedeEscribir(db, u, "comentarios");
  const enRevision = pideRevision(d.texto);
  const id = crypto.randomUUID();
  const ref = refComentario(d.post, id);
  if (enRevision) await db.hset(K.estados, ref, "revision" satisfies Estado);
  const c: ComentarioGuardado = { id, texto: d.texto, autor, creado: ahora, de: u.id };
  await db.hset(K.comentarios(d.post), id, c);
  await Promise.all([enRevision ? 0 : db.hincrby(K.cantidad, d.post, 1), db.lpush(K.mios(u.id), ref)]);
  return { id, enRevision };
}

/** "Ya apareció", "Puesto cubierto": sale del mapa y queda marcado en el foro. */
export async function resolver(db: Almacen, u: Usuario, id: string, resuelto: boolean) {
  const post = await db.hget<PostGuardado>(K.posts, id);
  if (!post) throw new Aviso("Esa publicación no está o fue retirada.", 404);
  if (post.de !== u.id && !u.admin) throw new Aviso("Solo lo puede marcar quien lo publicó.", 403);
  if (!post.clase) throw new Aviso("Esa publicación no se puede marcar así.");
  await db.hset(K.posts, id, { ...post, resuelto });
}

// ===== Denunciar, borrar y moderar =====

async function buscar(db: Almacen, ref: Ref): Promise<{ de: string; titulo: string | null; texto: string; autor: string; creado: number; tema?: Tema; clase?: string | null; lugar?: LugarForo | null; fotos?: unknown[] }> {
  const [tipo, post, comentario] = ref.split(":");
  const x =
    tipo === "p"
      ? await db.hget<PostGuardado>(K.posts, post)
      : await db.hget<ComentarioGuardado>(K.comentarios(post), comentario);
  if (!x) throw new Aviso("Eso ya no está.", 404);
  return { titulo: null, ...x };
}

async function ocultar(db: Almacen, ref: Ref) {
  // Solo si no tiene estado: lo aprobado por un moderador no se vuelve a ocultar
  if (await db.hsetnx(K.estados, ref, "oculto" satisfies Estado)) {
    const [tipo, post] = ref.split(":");
    if (tipo === "c") await db.hincrby(K.cantidad, post, -1);
  }
}

export async function denunciar(db: Almacen, u: Usuario, ref: Ref): Promise<{ contada: boolean }> {
  const x = await buscar(db, ref);
  if (x.de === u.id) throw new Aviso("No podés denunciar algo tuyo. Si querés, borralo.");
  if (await db.hget(K.bloqueados, u.id)) throw new Aviso("Tu cuenta está bloqueada en el foro.", 403);
  if (!(await db.sadd(`foro:d:${ref}`, u.id, 365 * 24 * 3600))) return { contada: false };
  if ((await db.hincrby(K.denuncias, ref, 1)) >= PARA_OCULTAR) await ocultar(db, ref);
  return { contada: true };
}

async function eliminar(db: Almacen, ref: Ref) {
  const [tipo, post, comentario] = ref.split(":");
  const { tema, clase, fotos } = await buscar(db, ref);
  if (tipo === "p") {
    const comentarios = Object.keys(await db.hgetall(K.comentarios(post))).map((c) => refComentario(post, c));
    await Promise.all([
      db.lrem(K.ids, post),
      db.lrem(K.mapa, post),
      db.lrem(K.tema(tema!), post),
      clase && db.lrem(K.tema(tema!, clase), post),
      ...(fotos ?? []).map((_, i) => db.del(K.foto(post, i))),
      db.del(K.foto(post, "mini")),
      db.del(K.telefono(post)),
      db.hdel(K.posts, post),
      db.del(K.comentarios(post)),
      db.hdel(K.cantidad, post),
      db.hdel(K.denuncias, ref, ...comentarios),
    ]);
    // Los estados al final: mientras tanto sigue oculto
    await db.hdel(K.estados, ref, ...comentarios);
    return;
  }
  const estado = await db.hget<Estado>(K.estados, ref);
  if ((await db.hdel(K.comentarios(post), comentario)) === 1 && seVe(estado ?? undefined)) await db.hincrby(K.cantidad, post, -1);
  await Promise.all([db.hdel(K.denuncias, ref), db.hdel(K.estados, ref)]);
}

export async function borrar(db: Almacen, u: Usuario, ref: Ref) {
  const x = await buscar(db, ref);
  if (x.de !== u.id && !u.admin) throw new Aviso("Solo podés borrar lo que escribiste vos.", 403);
  await eliminar(db, ref);
  await db.lrem(K.mios(x.de), ref);
}

const lugarEnTexto = (l?: LugarForo | null) => {
  if (!l) return null;
  const barrio = barrioPorId(l.barrio)?.nombre;
  return barrio && !l.nombre.includes(barrio) ? `${l.nombre} (${barrio})` : l.nombre;
};

export type Decision = "aprobar" | "borrar" | "bloquear";

export function exigirAdmin(u: Usuario) {
  if (!u.admin) throw new Aviso("No tenés permiso para esto.", 403);
}

export async function cola(db: Almacen, u: Usuario): Promise<{ cola: EnCola[]; bloqueados: { id: string; autor: string; cuando: number }[] }> {
  exigirAdmin(u);
  const [estados, denuncias, bloqueados] = await Promise.all([
    db.hgetall<Estado>(K.estados),
    db.hgetall<number>(K.denuncias),
    db.hgetall<{ autor: string; cuando: number }>(K.bloqueados),
  ]);
  const items = await Promise.all(
    Object.entries(estados)
      .filter(([, e]) => !seVe(e))
      .map(async ([ref, motivo]): Promise<EnCola[]> => {
        const [tipo, post] = ref.split(":");
        const [x, telefono] = await Promise.all([buscar(db, ref).catch(() => null), tipo === "p" ? db.tomar(K.telefono(post)) : null]);
        return x
          ? [{ ref, motivo: motivo as EnCola["motivo"], titulo: x.titulo, texto: x.texto, autor: x.autor, creado: x.creado, denuncias: denuncias[ref] ?? 0, lugar: lugarEnTexto(x.lugar), telefono, fotos: x.fotos?.length ?? 0 }]
          : [];
      }),
  );
  return {
    cola: items.flat().sort((a, b) => a.creado - b.creado),
    bloqueados: Object.entries(bloqueados).map(([id, b]) => ({ id, ...b })),
  };
}

export async function moderar(db: Almacen, u: Usuario, ref: Ref, decision: Decision, ahora = Date.now()) {
  exigirAdmin(u);
  const x = await buscar(db, ref);
  if (decision === "aprobar") {
    const antes = await db.hget<Estado>(K.estados, ref);
    await db.hset(K.estados, ref, "aprobado" satisfies Estado);
    const [tipo, post] = ref.split(":");
    if (tipo === "c" && !seVe(antes ?? undefined)) await db.hincrby(K.cantidad, post, 1);
    if (tipo === "p" && antes === "revision") await db.hincrby(K.aprobados, x.de, 1);
    return;
  }
  if (decision === "bloquear") {
    if (x.de === u.id) throw new Aviso("No te podés bloquear a vos.");
    await db.hset(K.bloqueados, x.de, { autor: x.autor, cuando: ahora });
  }
  await borrar(db, u, ref);
}

export async function desbloquear(db: Almacen, u: Usuario, id: string) {
  exigirAdmin(u);
  await db.hdel(K.bloqueados, id);
}
