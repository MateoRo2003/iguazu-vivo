// Trae los titulares de los medios locales por RSS, el canal que cada uno publica para eso.
// Se guarda el titular, el link, la hora, las categorías y la dirección de la foto. Nunca el texto ni la foto en sí.
// Los videos salen de los canales de YouTube de los medios, por su API, y se ven con el reproductor de YouTube.

import { createHash } from "node:crypto";
import { z } from "zod";
import MUESTRA from "@/datos/videos-noticias.json";
import type { Almacen } from "./almacen";
import { Aviso } from "./aviso";
import { exigirAdmin, type Usuario } from "./foro";
import { DIA, HORA, MIN } from "./tipos";
import { LISTA_MEDIOS, type Escondida, type Medio, type Noticia, type TemaNoticia, type Version } from "./titulares";

const K = {
  notas: "noticias",
  escondidas: "noticias:escondidas",
  /** Las fotos que hubo que buscar en la página de la nota. */
  fotos: "noticias:fotos",
  turno: (f: string) => `noticias:turno:${f}`,
};

interface Canal {
  url: string;
  /** Cada cuánto se consulta, como mucho. */
  cada: number;
  /** Cuánto se muestra cada nota. */
  dura: number;
}
export const CANALES: Record<Medio, Canal> = {
  voz: { url: "https://lavozdecataratas.com/feed/", cada: 30 * MIN, dura: 7 * DIA },
  actualizate: { url: "https://actualizateiguazu.com/v3/feed/", cada: 30 * MIN, dura: 7 * DIA },
  // Su robots.txt pide no pasar de 3 consultas por hora durante el día
  cvi: { url: "https://cvinoticias.com/v3/feed/", cada: HORA, dura: 7 * DIA },
  ahora: { url: "https://iguazuahora.com/feed/", cada: 30 * MIN, dura: 7 * DIA },
  // Publica poco: con una semana quedaría vacío
  muni: { url: "https://www.iguazu.gob.ar/feed/", cada: HORA, dura: 45 * DIA },
};

/** Clave de la API de YouTube. Sin ella se ven los videos de `videos-noticias.json`, elegidos a mano. */
const CLAVE_YOUTUBE = process.env.YOUTUBE_API_KEY || null;
/** Los que suben videos seguido. El código es el de su canal, sin "UC". */
const YOUTUBE: Partial<Record<Medio, string>> = { cvi: "JiM_c6nU_ry6xP1j65wdcA", ahora: "ELYGR926Fb3zje5HbEl8Nw" };
const YT = { cada: HORA, dura: 30 * DIA, max: 10 };

/**
 * De qué medios se muestran las fotos, y cuántas páginas se abren por turno para buscarlas cuando no vienen en el canal.
 * Si un medio no quiere, se saca de acá. La Municipalidad no está: bloquea que sus fotos se vean desde otra página.
 */
interface BuscarFotos {
  porTurno: number;
  turno: number;
  /** Una dirección que da las últimas notas con su foto, todas en un pedido. */
  lista?: string;
}
const FOTOS: Partial<Record<Medio, BuscarFotos>> = {
  voz: { porTurno: 5, turno: 3 * MIN },
  actualizate: { porTurno: 5, turno: 3 * MIN },
  ahora: { porTurno: 5, turno: 3 * MIN },
  // Con el canal suma 3 consultas por hora, lo que permite
  cvi: { porTurno: 1, turno: 31 * MIN, lista: "https://cvinoticias.com/v3/wp-json/wp/v2/posts" },
};

/** Si la página de una nota no respondió, cuándo se vuelve a probar. */
const REINTENTO = 6 * HORA;

const MAX_POR_MEDIO = 80;
const MAX_LARGO = 4_000_000;
/** Si lo guardado es más viejo que esto, se espera a traer lo nuevo antes de mostrar. */
const VIEJO = 2 * HORA;
const GUARDA_ESCONDIDAS = 60 * DIA;

export interface Nota extends Version {
  categorias: string[];
}
interface Guardado {
  leido: number;
  notas: Nota[];
}

// ===== Leer el canal =====

const NOMBRADAS: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", laquo: "«", raquo: "»" };
const deCodigo = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "");
const decodificar = (t: string) =>
  t.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w{2,8}));/gi, (todo, hex, dec, nombre) =>
    hex ? deCodigo(parseInt(hex, 16)) : dec ? deCodigo(Number(dec)) : NOMBRADAS[nombre.toLowerCase()] ?? todo);
const limpio = (t: string) => decodificar(t.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
const partes = (xml: string, k: string) => [...xml.matchAll(new RegExp(`<${k}(?:\\s[^>]*)?>([\\s\\S]*?)</${k}>`, "g"))].map((m) => limpio(m[1]));

/** Una dirección, solo si es del mismo medio. */
function enlace(t: string, medio: Medio): URL | null {
  const casa = new URL(CANALES[medio].url).hostname.replace(/^www\./, "");
  const u = URL.parse(t);
  return u?.protocol === "https:" && (u.hostname === casa || u.hostname.endsWith(`.${casa}`)) ? u : null;
}

/** De todos los tamaños de una imagen, uno que se vea bien en un teléfono sin pesar de más. */
function fotoDe(img: string, medio: Medio): string | null {
  const atributo = (k: string) => decodificar(img.match(new RegExp(`\\s${k}=["']([^"']+)`))?.[1] ?? "");
  const tamanos = (atributo("srcset") || atributo("data-srcset")).split(/,\s+/).map((x) => x.trim().split(/\s+/))
    .map(([u, w]) => ({ u, w: parseInt(w ?? "") || 0 })).filter((x) => x.w).sort((a, b) => a.w - b.w);
  const elegida = (tamanos.find((x) => x.w >= 700) ?? tamanos.at(-1))?.u ?? [atributo("src"), atributo("data-src")].find((x) => x.startsWith("https:"));
  const u = elegida ? enlace(elegida, medio) : null;
  return u && /\.(?:jpe?g|png|webp|avif)$/i.test(u.pathname) ? u.href : null;
}
const fotoEntre = (imgs: string[], medio: Medio) => imgs.map((i) => fotoDe(i, medio)).find(Boolean) ?? undefined;
const IMG = /<img\s[^>]*>/g;

/** La foto principal de la página de una nota. */
export function fotoDePagina(html: string, medio: Medio): string | undefined {
  const og = html.match(/<meta[^>]+property=["']og:image["'][^>]*>/)?.[0].match(/content=["']([^"']+)/)?.[1];
  const deOg = og && fotoEntre([`<img src="${og}">`], medio);
  if (deOg) return deOg;
  const principal = (html.match(IMG) ?? []).filter((i) => /wp-post-image/.test(i));
  const cuerpo = (html.slice(Math.max(0, html.indexOf("<h1"))).match(IMG) ?? []).filter((i) => /attachment-(?:large|full)|wp-image-/.test(i));
  return fotoEntre([...principal.slice(0, 1), ...cuerpo], medio);
}

const ConFoto = z.array(z.object({ link: z.string(), yoast_head_json: z.object({ og_image: z.array(z.object({ url: z.string() })).optional() }).optional() }));
/** De la lista de notas de un medio, la foto de cada una, por la dirección de la nota. */
export const fotosDeLista = (json: string, medio: Medio): Map<string, string> =>
  new Map(ConFoto.parse(JSON.parse(json)).flatMap(({ link, yoast_head_json: y }) => {
    const foto = fotoEntre((y?.og_image ?? []).map((i) => `<img src="${i.url}">`), medio);
    return foto ? [[link, foto] as const] : [];
  }));

export function leerCanal(xml: string, medio: Medio, ahora: number): Nota[] {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].flatMap(([item]) => {
    const [titulo] = partes(item, "title");
    const u = enlace(partes(item, "link")[0] ?? "", medio);
    const fecha = Date.parse(partes(item, "pubDate")[0] ?? "");
    if (!titulo || !u || Number.isNaN(fecha)) return [];
    const id = createHash("sha256").update(u.origin + u.pathname).digest("hex").slice(0, 16);
    const categorias = partes(item, "category").filter(Boolean).slice(0, 12).map((c) => c.slice(0, 40));
    const foto = FOTOS[medio] && fotoEntre(item.match(IMG) ?? [], medio);
    return [{ id, medio, titulo: titulo.slice(0, 220), link: u.href, fecha: Math.min(fecha, ahora), categorias, ...(foto && { foto }) }];
  });
}

const notaDeVideo = (medio: Medio, id: string, titulo: string, fecha: number, vertical: boolean): Nota => ({
  // La etiqueta es para YouTube, no para leer
  id: `yt-${id}`, medio, titulo: titulo.replace(/\s*#shorts?\b/gi, "").trim().slice(0, 220), fecha, categorias: [], video: { id, vertical },
  link: `https://www.youtube.com/${vertical ? "shorts/" : "watch?v="}${id}`,
});

const Lista = z.object({
  items: z.array(z.object({
    snippet: z.object({ title: z.string() }),
    contentDetails: z.object({ videoId: z.string().regex(/^[\w-]{11}$/), videoPublishedAt: z.iso.datetime().optional() }),
  })),
});
/** Una lista de videos, como la da la API de YouTube. Los privados y borrados vienen sin fecha. */
// Un corto de más de un minuto puede venir en la lista de los comunes: se reconoce por la etiqueta
export const leerVideos = (json: string, medio: Medio, vertical: boolean, ahora: number): Nota[] =>
  Lista.parse(JSON.parse(json)).items.flatMap(({ snippet, contentDetails: c }) =>
    c.videoPublishedAt ? [notaDeVideo(medio, c.videoId, snippet.title, Math.min(Date.parse(c.videoPublishedAt), ahora), vertical || /#shorts?\b/i.test(snippet.title))] : []);

async function traer(url: string, clave?: string): Promise<string> {
  const r = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; lector-rss/1.0)", Accept: "application/rss+xml, application/xml;q=0.9, text/html;q=0.8", ...(clave && { "X-Goog-Api-Key": clave }) },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`respondió ${r.status}`);
  const t = await r.text();
  if (t.length > MAX_LARGO) throw new Error("es demasiado grande");
  return t;
}

// ===== Elegir =====

const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Policiales y accidentes, por palabras: así que a alguna le puede tocar otro tema. */
const POLICIAL = new RegExp(`\\b(?:${[
  "polici(?:a|as|al|ales)", "judicial(?:es)?", "deten(?:id[oa]s?|cion|ciones)", "detuv\\w+", "detien\\w+", "aprehen\\w+", "demorad[oa]s?", "arrest\\w+",
  "rob(?:o|os|aron|ada|ado|adas|ados|ar|aba|aban)", "hurt\\w+", "asalt\\w+", "ladr\\w+", "allana\\w+", "secuestr\\w+", "contraband\\w+", "narco\\w*", "drogas?", "marihuana", "cocaina",
  "femicid\\w+", "homicid\\w+", "asesin\\w+", "crimen(?:es)?", "mat(?:o|aron)", "mur(?:io|ieron)", "muere[n]?", "muert\\w+", "fallec\\w+", "cadaver\\w*", "sin vida", "suicid\\w+", "ahog\\w+",
  "abus(?:o|os|ador|ar|aron)", "viola(?:cion|dor|ron)", "violencia", "agre(?:dio|dieron|sion|siones|sor)", "atac(?:o|aron)", "amenaz\\w+", "apunal\\w+", "machet\\w+", "tiro(?:s|teo)", "disparos", "balead\\w+", "balazos?", "armas?",
  "herid[oa]s?", "lesionad[oa]s?", "accidente\\w*", "choque\\w*", "choc(?:o|aron)", "siniestro\\w*", "volc(?:o|aron)", "vuelco\\w*", "despist\\w+", "atropell\\w+", "embisti\\w+",
  "profug\\w+", "imputad\\w+", "condena\\w*", "prision", "fiscal(?:ia)?", "victimas?", "estafa\\w*", "desaparecid[oa]s?", "desaparec(?:io|ieron)",
].join("|")})\\b`);
/** "Navidad sin heridos ni intoxicados" es una buena noticia. */
const SIN = /\bsin (?!vida)\w+(?: ni \w+)?/g;
const DE_ACA = /iguazu|catarata|yaguarete|tancredo|garganta del diablo|600 hectareas/;
const DE_AFUERA = /^(?:nacional(?:es)?|internacional(?:es)?|mundo|pais)$/;

/** Entran todos los temas. Lo único que queda afuera es lo del país y del mundo que no nombra a Iguazú. */
export function sirve(n: Nota): boolean {
  if (n.medio === "muni") return true;
  const categorias = n.categorias.map(plano);
  return DE_ACA.test(plano(n.titulo)) || !categorias.some((c) => DE_AFUERA.test(c)) || categorias.some((c) => DE_ACA.test(c));
}

/** En orden: gana el primero que coincide. */
const PISTAS: [TemaNoticia, RegExp][] = [
  ["deportes", /\b(?:deport\w*|futbol\w*|voley\w*|basquet\w*|rugby|torneo\w*|campeon\w*|marato\w*|atlet\w*|ciclis\w*|liga|copa)\b/],
  ["clima", /\b(?:clima\w*|tiempo|torment\w*|lluvi\w*|calor|temperatura\w*|granizo|frio|heladas?|crecida\w*|inunda\w*|caudal|pronostico|temporal|eclipse)\b/],
  ["servicios", /\b(?:energia|electric\w*|emsa|imas|suministro|agua|luz|cloaca\w*|residuos|basura|colectivos?|boleto|asfalt\w*|obras?|internet)\b/],
  ["frontera", /\b(?:puentes?|fronter\w*|aduana\w*|migra\w*|foz|gendarmeria|prefectura|itaipu)\b/],
  ["salud", /\b(?:salud|hospital\w*|samic|vacun\w*|dengue|medic\w*|cancer|caps)\b/],
  ["educacion", /\b(?:escuela\w*|escolar\w*|docente\w*|educa\w*|universi\w*|alumn\w*|estudiant\w*|neni)\b/],
  ["cultura", /\b(?:cultur\w*|music\w*|festival\w*|fiestas?|arte|artist\w*|teatro|danza|muestra|museo|libro|cine|feria|navidad|papanoel\w*|motopapanoel\w*|carnaval\w*)\b/],
  ["turismo", /\b(?:turis\w*|hotel\w*|cataratas|parque nacional|visitantes|yaguarete)\b/],
];

export function temaDe(n: Nota): TemaNoticia {
  if ([n.titulo, ...n.categorias].some((t) => POLICIAL.test(plano(t).replace(SIN, " ")))) return "policiales";
  // Primero el titular: las categorías son más generales
  for (const texto of [plano(n.titulo), n.categorias.map(plano).join(" ")]) {
    const p = PISTAS.find(([, r]) => r.test(texto));
    if (p) return p[0];
  }
  return "ciudad";
}

// ===== Juntar las que cuentan lo mismo =====

const COMUNES = new Set(["para", "como", "cual", "cuales", "quien", "quienes", "este", "esta", "estos", "estas", "desde", "hasta", "sobre", "entre", "tras", "ante", "pese", "tres", "cuatro", "fueron", "sera", "seran", "tiene", "hubo", "haber", "podria", "nuevo", "nueva", "gran", "mas", "todo", "toda", "todos", "hoy", "que", "por", "con", "los", "las", "una", "del", "sus", "son", "fue", "misiones", "puerto", "iguazu", "ciudad", "noticias", "actualidad", "locales", "sociedad", "informacion", "general", "provinciales", "tapa1", "tapa2", "tapa3", "ahora"]);
/** Las raíces de las palabras que importan: "emitió" y "emite" cuentan igual. */
const raices = (t: string) => new Set(plano(t).split(/[^a-z0-9]+/).filter((p) => p.length > 2 && !COMUNES.has(p)).map((p) => p.slice(0, p.length > 6 ? 5 : 4)));
const comunes = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)).length;

export function mismaNoticia(a: Nota, b: Nota): boolean {
  if (a.medio === b.medio) return false;
  const lejos = Math.abs(a.fecha - b.fecha);
  if (lejos > 4 * DIA) return false;
  const [ta, tb] = [raices(a.titulo), raices(b.titulo)];
  const chico = Math.min(ta.size, tb.size);
  const titulos = comunes(ta, tb);
  if (!chico || !titulos) return false;
  if (titulos >= 2 && titulos / chico >= 0.4 && lejos < 36 * HORA) return true;
  const todo = (n: Nota) => raices(`${n.titulo} ${n.categorias.join(" ")}`);
  const c = comunes(todo(a), todo(b));
  return c >= 3 && c / chico >= 0.6;
}

const paraMostrar = ({ id, medio, titulo, link, fecha, foto, video }: Nota): Version => ({ id, medio, titulo, link, fecha, foto, video });

/** De lo más nuevo a lo más viejo. En cada una, primero la versión que salió antes. */
export function juntar(notas: Nota[]): Noticia[] {
  const grupos: Nota[][] = [];
  for (const n of [...notas].sort((a, b) => a.fecha - b.fecha)) {
    const g = grupos.find((x) => x.every((y) => y.medio !== n.medio) && x.some((y) => mismaNoticia(y, n)));
    if (g) g.push(n);
    else grupos.push([n]);
  }
  return grupos
    .map((g) => ({ tema: temaDe(g[0]), versiones: g.map(paraMostrar) }))
    .sort((a, b) => b.versiones[0].fecha - a.versiones[0].fecha);
}

// ===== Guardar y mostrar =====

type Traer = (url: string, clave?: string) => Promise<string>;
type Todo = Record<string, Guardado>;

interface Fuente {
  clave: string;
  medio: Medio;
  cada: number;
  dura: number;
  max: number;
  leer(traer: Traer, ahora: number): Promise<Nota[]>;
}
const FUENTES: Fuente[] = [
  ...LISTA_MEDIOS.map((medio): Fuente => ({
    clave: medio, medio, max: MAX_POR_MEDIO, cada: CANALES[medio].cada, dura: CANALES[medio].dura,
    leer: async (traer, ahora) => leerCanal(await traer(CANALES[medio].url), medio, ahora),
  })),
  ...(CLAVE_YOUTUBE ? Object.entries(YOUTUBE) as [Medio, string][] : []).map(([medio, canal]): Fuente => ({
    ...YT, clave: `yt-${medio}`, medio,
    // Los cortos y los comunes por separado: así no entran las transmisiones en vivo, que duran horas
    leer: async (traer, ahora) => {
      const listas = await Promise.allSettled((["UUSH", "UULF"] as const).map(async (t) =>
        leerVideos(await traer(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=15&playlistId=${t}${canal}`, CLAVE_YOUTUBE!), medio, t === "UUSH", ahora)));
      if (listas.every((l) => l.status === "rejected")) throw new Error("YouTube no respondió");
      return listas.flatMap((l) => (l.status === "fulfilled" ? l.value : []));
    },
  })),
];
const ELEGIDOS: Nota[] = CLAVE_YOUTUBE ? [] : MUESTRA.map((v) => notaDeVideo(v.medio as Medio, v.id, v.titulo, Date.parse(v.fecha), v.vertical));
const leTocaA = (f: Fuente, todo: Todo, ahora: number) => ahora - (todo[f.clave]?.leido ?? 0) >= f.cada;

/** Consulta las fuentes a las que ya les toca. El turno evita que dos visitas pregunten a la vez. */
export async function actualizar(db: Almacen, ahora = Date.now(), leer: Traer = traer): Promise<void> {
  const todo = await guardadas(db);
  await Promise.all(FUENTES.filter((f) => leTocaA(f, todo, ahora)).map(async (f) => {
    if ((await db.contar(K.turno(f.clave), f.cada / 1000)) !== 1) return;
    try {
      const nuevas = await f.leer(leer, ahora);
      const ids = new Set(nuevas.map((n) => n.id));
      const notas = [...nuevas, ...(todo[f.clave]?.notas ?? []).filter((n) => !ids.has(n.id))]
        .filter((n) => ahora - n.fecha < f.dura).sort((a, b) => b.fecha - a.fecha).slice(0, f.max);
      await db.hset(K.notas, f.clave, { leido: ahora, notas } satisfies Guardado);
    } catch (e) {
      // Si un medio no responde, quedan sus notas anteriores
      console.error("noticias", f.clave, e instanceof Error ? e.message : e);
    }
  }));
}

const guardadas = (db: Almacen): Promise<Todo> => db.hgetall<Guardado>(K.notas);
const CON_FOTO = Object.entries(FOTOS) as [Medio, BuscarFotos][];
/** Sin `url`, se buscó y no tiene. Con `otra`, no se pudo saber: desde esa hora se prueba de nuevo en la página de la nota. */
interface Foto {
  url: string;
  otra?: number;
}
type Fotos = Record<string, Foto>;
const sinFoto = (g: Guardado | undefined, fotos: Fotos, ahora: number) =>
  (g?.notas ?? []).filter((n) => !n.foto && (!fotos[n.id] || ahora >= (fotos[n.id].otra ?? Infinity)) && sirve(n));

/** Busca en la página de la nota las fotos que no vinieron en el canal. De a pocas, para no molestar al medio. */
export async function completarFotos(db: Almacen, ahora = Date.now(), leer: Traer = traer): Promise<void> {
  const [todo, fotos] = await Promise.all([guardadas(db), db.hgetall<Foto>(K.fotos)]);
  const vivas = new Set(Object.values(todo).flatMap((g) => g.notas.map((n) => n.id)));
  const viejas = Object.keys(fotos).filter((id) => !vivas.has(id));
  if (viejas.length) await db.hdel(K.fotos, ...viejas);
  await Promise.all(CON_FOTO.map(async ([m, { porTurno, turno, lista }]) => {
    const faltan = sinFoto(todo[m], fotos, ahora);
    // CVI pide un minuto entre una consulta y otra
    if (!faltan.length || (m === "cvi" && ahora - todo[m].leido < MIN)) return;
    if ((await db.contar(K.turno(`fotos:${m}`), turno / 1000)) !== 1) return;
    const guardar = (n: Nota, foto: Foto) => db.hset(K.fotos, n.id, foto);
    const nuevas = faltan.filter((n) => !fotos[n.id]);
    if (lista && nuevas.length) {
      try {
        const deLista = fotosDeLista(await leer(lista), m);
        // La que no está en la lista se busca en su página, en otro turno
        await Promise.all(nuevas.map((n) => guardar(n, deLista.has(n.link) ? { url: deLista.get(n.link)! } : { url: "", otra: ahora })));
      } catch (e) {
        console.error("noticias fotos", m, e instanceof Error ? e.message : e);
      }
      return;
    }
    for (const n of faltan.slice(0, porTurno))
      await guardar(n, await leer(n.link).then((h) => ({ url: fotoDePagina(h, m) ?? "" }), () => ({ url: "", otra: ahora + REINTENTO })));
  }));
}

export interface Resultado {
  lista: Noticia[];
  videos: Noticia[];
  /** Lo que queda por traer: titulares nuevos y fotos. */
  falta: (() => Promise<void>) | null;
}

export async function noticias(db: Almacen, ahora = Date.now(), leer: Traer = traer): Promise<Resultado> {
  let todo = await guardadas(db);
  let toca = FUENTES.some((f) => leTocaA(f, todo, ahora));
  if (toca && ahora - Math.max(...FUENTES.map((f) => todo[f.clave]?.leido ?? 0)) > VIEJO) {
    await actualizar(db, ahora, leer);
    toca = false;
    todo = await guardadas(db);
  }
  if (!Object.keys(todo).length) throw new Aviso("Todavía no pudimos traer las noticias. Probá de nuevo en un rato.", 503);
  const [fuera, fotos] = await Promise.all([db.hgetall<Escondida>(K.escondidas), db.hgetall<Foto>(K.fotos)]);
  const seVe = (n: Nota, dura: number) => ahora - n.fecha < dura && !fuera[n.id] && sirve(n);
  const deFuentes = (video: boolean) => FUENTES.filter((f) => f.clave.startsWith("yt-") === video).flatMap((f) => (todo[f.clave]?.notas ?? []).filter((n) => seVe(n, f.dura)));
  const notas = deFuentes(false).map((n) => (!n.foto && fotos[n.id]?.url ? { ...n, foto: fotos[n.id].url } : n));
  const videos = [...deFuentes(true), ...ELEGIDOS.filter((n) => seVe(n, YT.dura))].sort((a, b) => b.fecha - a.fecha)
    .map((n): Noticia => ({ tema: temaDe(n), versiones: [paraMostrar(n)] }));
  const buscar = toca || CON_FOTO.some(([m]) => sinFoto(todo[m], fotos, ahora).length > 0);
  return {
    lista: juntar(notas),
    videos,
    falta: buscar ? async () => {
      if (toca) await actualizar(db, ahora, leer);
      await completarFotos(db, ahora, leer);
    } : null,
  };
}

// ===== Lo que hace quien administra =====

export async function esconder(db: Almacen, u: Usuario, ids: string[], ahora = Date.now()) {
  exigirAdmin(u);
  const notas = [...Object.values(await guardadas(db)).flatMap((g) => g.notas), ...ELEGIDOS];
  await Promise.all(notas.filter((n) => ids.includes(n.id)).map((n) =>
    db.hset(K.escondidas, n.id, { id: n.id, titulo: n.titulo, medio: n.medio, cuando: ahora } satisfies Escondida)));
}

export async function mostrarDeNuevo(db: Almacen, u: Usuario, id: string) {
  exigirAdmin(u);
  await db.hdel(K.escondidas, id);
}

export async function escondidas(db: Almacen, u: Usuario, ahora = Date.now()): Promise<Escondida[]> {
  exigirAdmin(u);
  const todas = Object.values(await db.hgetall<Escondida>(K.escondidas));
  // Para entonces la nota ya no se muestra
  const viejas = todas.filter((e) => ahora - e.cuando >= GUARDA_ESCONDIDAS).map((e) => e.id);
  if (viejas.length) await db.hdel(K.escondidas, ...viejas);
  return todas.filter((e) => !viejas.includes(e.id)).sort((a, b) => b.cuando - a.cuando);
}
