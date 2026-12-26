// Trae los titulares de los medios locales por RSS, el canal que cada uno publica para eso.
// Se guarda solo el titular, el link, la hora y las categorías. Nunca el texto ni las fotos.

import { createHash } from "node:crypto";
import type { Almacen } from "./almacen";
import { Aviso } from "./aviso";
import { exigirAdmin, type Usuario } from "./foro";
import { DIA, HORA, MIN } from "./tipos";
import { LISTA_MEDIOS, type Escondida, type Medio, type Noticia, type TemaNoticia, type Version } from "./titulares";

const K = { notas: "noticias", escondidas: "noticias:escondidas", turno: (m: Medio) => `noticias:turno:${m}` };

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

/** Dirección de la nota, solo si es del mismo medio. */
function enlace(t: string, medio: Medio): URL | null {
  const raiz = (h: string) => h.replace(/^www\./, "");
  const u = URL.parse(t);
  return u?.protocol === "https:" && raiz(u.hostname) === raiz(new URL(CANALES[medio].url).hostname) ? u : null;
}

export function leerCanal(xml: string, medio: Medio, ahora: number): Nota[] {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].flatMap(([item]) => {
    const [titulo] = partes(item, "title");
    const u = enlace(partes(item, "link")[0] ?? "", medio);
    const fecha = Date.parse(partes(item, "pubDate")[0] ?? "");
    if (!titulo || !u || Number.isNaN(fecha)) return [];
    const id = createHash("sha256").update(u.origin + u.pathname).digest("hex").slice(0, 16);
    const categorias = partes(item, "category").filter(Boolean).slice(0, 12).map((c) => c.slice(0, 40));
    return [{ id, medio, titulo: titulo.slice(0, 220), link: u.href, fecha: Math.min(fecha, ahora), categorias }];
  });
}

async function traer(medio: Medio): Promise<string> {
  const r = await fetch(CANALES[medio].url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; lector-rss/1.0)", Accept: "application/rss+xml, application/xml;q=0.9" },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`${medio}: respondió ${r.status}`);
  const t = await r.text();
  if (t.length > MAX_LARGO) throw new Error(`${medio}: el canal es demasiado grande`);
  return t;
}

// ===== Elegir =====

const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Policiales y accidentes: suelen traer nombres de personas. Se mira por palabras, así que alguna se puede escapar. */
const POLICIAL = new RegExp(`\\b(?:${[
  "polici(?:a|as|al|ales)", "judicial(?:es)?", "deten(?:id[oa]s?|cion|ciones)", "detuv\\w+", "detien\\w+", "aprehen\\w+", "demorad[oa]s?", "arrest\\w+",
  "rob(?:o|os|aron|ada|ado|adas|ados|ar|aba|aban)", "hurt\\w+", "asalt\\w+", "ladr\\w+", "allana\\w+", "secuestr\\w+", "contraband\\w+", "narco\\w*", "drogas?", "marihuana", "cocaina",
  "femicid\\w+", "homicid\\w+", "asesin\\w+", "crimen(?:es)?", "mat(?:o|aron)", "mur(?:io|ieron)", "muert\\w+", "fallec\\w+", "cadaver\\w*", "sin vida", "suicid\\w+", "ahog\\w+",
  "abus(?:o|os|ador|ar|aron)", "viola(?:cion|dor|ron)", "violencia", "agre(?:dio|dieron|sion|siones|sor)", "atac(?:o|aron)", "amenaz\\w+", "apunal\\w+", "machet\\w+", "tiro(?:s|teo)", "balead\\w+", "armas?",
  "herid[oa]s?", "lesionad[oa]s?", "accidente\\w*", "choque\\w*", "choc(?:o|aron)", "siniestro\\w*", "volc(?:o|aron)", "vuelco\\w*", "despist\\w+", "atropell\\w+", "embisti\\w+",
  "profug\\w+", "imputad\\w+", "condena\\w*", "prision", "fiscal(?:ia)?", "victimas?", "estafa\\w*", "desaparecid[oa]s?",
].join("|")})\\b`);
/** "Navidad sin heridos ni intoxicados" es una buena noticia. */
const SIN = /\bsin (?!vida)\w+(?: ni \w+)?/g;
const DE_ACA = /iguazu|catarata|yaguarete|tancredo|garganta del diablo|600 hectareas/;
const DE_AFUERA = /^(?:nacional(?:es)?|internacional(?:es)?|mundo|pais|economia|efemerides|espectaculos?|farandula|tecnologia)$/;

export function sirve(n: Nota): boolean {
  if (n.medio === "muni") return true;
  const titulo = plano(n.titulo).replace(SIN, " ");
  const categorias = n.categorias.map(plano);
  if (POLICIAL.test(titulo) || categorias.some((c) => POLICIAL.test(c))) return false;
  return DE_ACA.test(titulo) || !categorias.some((c) => DE_AFUERA.test(c)) || categorias.some((c) => DE_ACA.test(c));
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

/** De lo más nuevo a lo más viejo. En cada una, primero la versión que salió antes. */
export function juntar(notas: Nota[]): Noticia[] {
  const grupos: Nota[][] = [];
  for (const n of [...notas].sort((a, b) => a.fecha - b.fecha)) {
    const g = grupos.find((x) => x.every((y) => y.medio !== n.medio) && x.some((y) => mismaNoticia(y, n)));
    if (g) g.push(n);
    else grupos.push([n]);
  }
  return grupos
    .map((g) => ({ tema: temaDe(g[0]), versiones: g.map(({ id, medio, titulo, link, fecha }) => ({ id, medio, titulo, link, fecha })) }))
    .sort((a, b) => b.versiones[0].fecha - a.versiones[0].fecha);
}

// ===== Guardar y mostrar =====

type Traer = (m: Medio) => Promise<string>;
type Todo = Partial<Record<Medio, Guardado>>;

/** Consulta los medios a los que ya les toca. El turno evita que dos visitas pregunten a la vez. */
export async function actualizar(db: Almacen, ahora = Date.now(), leer: Traer = traer): Promise<void> {
  const todo: Todo = await db.hgetall<Guardado>(K.notas);
  await Promise.all(LISTA_MEDIOS.map(async (m) => {
    const { cada, dura } = CANALES[m];
    if (ahora - (todo[m]?.leido ?? 0) < cada) return;
    if ((await db.contar(K.turno(m), cada / 1000)) !== 1) return;
    try {
      const nuevas = leerCanal(await leer(m), m, ahora);
      const ids = new Set(nuevas.map((n) => n.id));
      const notas = [...nuevas, ...(todo[m]?.notas ?? []).filter((n) => !ids.has(n.id))]
        .filter((n) => ahora - n.fecha < dura).sort((a, b) => b.fecha - a.fecha).slice(0, MAX_POR_MEDIO);
      await db.hset(K.notas, m, { leido: ahora, notas } satisfies Guardado);
    } catch (e) {
      // Si un medio no responde, quedan sus notas anteriores
      console.error("noticias", m, e instanceof Error ? e.message : e);
    }
  }));
}

const guardadas = (db: Almacen): Promise<Todo> => db.hgetall<Guardado>(K.notas);

/** `falta` es lo que conviene hacer después de responder, para que nadie espere. */
export async function noticias(db: Almacen, ahora = Date.now(), leer: Traer = traer): Promise<{ lista: Noticia[]; falta: (() => Promise<void>) | null }> {
  let todo = await guardadas(db);
  const leidos = LISTA_MEDIOS.map((m) => todo[m]?.leido ?? 0);
  let falta = LISTA_MEDIOS.some((m, i) => ahora - leidos[i] >= CANALES[m].cada) ? () => actualizar(db, ahora, leer) : null;
  if (falta && ahora - Math.max(...leidos) > VIEJO) {
    await falta();
    falta = null;
    todo = await guardadas(db);
  }
  if (!Object.keys(todo).length) throw new Aviso("Todavía no pudimos traer las noticias. Probá de nuevo en un rato.", 503);
  const fuera = await db.hgetall<Escondida>(K.escondidas);
  const notas = LISTA_MEDIOS.flatMap((m) => todo[m]?.notas ?? []).filter((n) => ahora - n.fecha < CANALES[n.medio].dura && !fuera[n.id] && sirve(n));
  return { lista: juntar(notas), falta };
}

// ===== Lo que hace quien administra =====

export async function esconder(db: Almacen, u: Usuario, ids: string[], ahora = Date.now()) {
  exigirAdmin(u);
  const notas = Object.values(await guardadas(db)).flatMap((g) => g.notas);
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
