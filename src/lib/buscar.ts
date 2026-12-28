// Buscador de calles, esquinas, barrios, lugares útiles y problemas. Perdona acentos, abreviaturas y faltas comunes
// ("irigoyen" encuentra Yrigoyen). Pesa por los datos de las calles: en el navegador se carga aparte.

import { BARRIOS, barrioDe, barrioPorId, conBarrio } from "./barrios";
import { CALLES, LISTA_ESQUINAS } from "./calles";
import { CAPAS_FORO, nombreCapa, type Capa } from "./filtros";
import { distancia, type Punto } from "./geo";
import { LUGARES } from "./lugares";
import { LISTA_TIPOS } from "./tipos";

export type Resultado =
  | { tipo: "calle"; nombre: string; detalle: string }
  | { tipo: "esquina"; nombre: string; detalle: string; punto: Punto }
  | { tipo: "barrio"; nombre: string; detalle: string; id: string }
  | { tipo: "capa"; nombre: string; detalle: string; capa: Capa }
  | { tipo: "sitio"; nombre: string; detalle: string; id: string }
  | { tipo: "puente"; nombre: string; detalle: string }
  | { tipo: "turno"; nombre: string; detalle: string };

export interface Busqueda {
  resultados: Resultado[];
  /** Escribieron una altura ("Brasil 450") y el mapa no tiene numeración. */
  sinAltura: boolean;
}

const ABREVIADAS: Record<string, string> = {
  avda: "avenida", gral: "general", pte: "presidente", pdte: "presidente", dr: "doctor", dra: "doctora", cnel: "coronel", sgto: "sargento",
  "1ro": "primero", "1ero": "primero",
};
/** No ayudan a encontrar nada: "calle Brasil" es "Brasil". */
const RELLENO = new Set(["calle", "barrio", "b", "de", "del", "la", "las", "el", "los"]);
/** Con esto no empieza el nombre que uno recuerda: "Quiroga", "Avenida Brasil". */
const TITULOS = new Set(["avenida", "doctor", "doctora", "ingeniero", "coronel", "gobernador", "presidente", "padre", "fray", "obispo", "sargento", ...RELLENO]);

/** Como suena, para perdonar b/v, s/z/c, y/i, h y letras dobles. */
const suena = (t: string) =>
  t.replace(/ll/g, "y").replace(/qu(?=[ei])/g, "k").replace(/h/g, "").replace(/v/g, "b").replace(/z|c(?=[ei])/g, "s").replace(/c/g, "k").replace(/y/g, "i").replace(/(\D)\1+/g, "$1");

const palabras = (texto: string) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\brn ?12\b/g, "ruta 12").match(/[a-z0-9]+/g) ?? [];

interface Entrada {
  todas: string[];
  /** Las palabras propias del nombre, sin "Avenida" ni "Doctor". */
  propias: string[];
}
const entrada = (nombre: string): Entrada => {
  const p = palabras(nombre);
  const propias = p.filter((x) => !TITULOS.has(x));
  return { todas: p.map(suena), propias: (propias.length ? propias : p).map(suena) };
};

function pedido(texto: string): string[] {
  const p = palabras(texto);
  const largas = p.map((x) => ABREVIADAS[x] ?? (x === "1" && p.length > 1 ? "primero" : x));
  const utiles = largas.filter((x) => !RELLENO.has(x));
  return (utiles.length ? utiles : largas).map(suena);
}

/** Cuanto más bajo, mejor. null: no coincide. */
function puntaje(q: string[], { todas, propias }: Entrada): number | null {
  if (!q.length || !q.every((x) => todas.some((t) => t.startsWith(x)))) return null;
  if (q.length === propias.length && q.every((x, i) => propias[i] === x)) return 0;
  return propias[0].startsWith(q[0]) ? 1 : 2;
}

const NOMBRES = new Map([...CALLES.keys()].map((n) => [n, entrada(n)]));
/** Entre dos que coinciden igual, primero la más larga: suele ser la que buscan. */
const LARGOS = new Map([...CALLES].map(([n, tramos]) => [
  n,
  tramos.reduce((s, t) => s + t.slice(1).reduce((m, [lat, lng], i) => m + distancia({ lat: t[i][0], lng: t[i][1] }, { lat, lng }), 0), 0),
]));
const ZONAS = BARRIOS.map((b) => ({ b, e: entrada(b.nombre) }));
/** Las paradas sin nombre no se buscan: se ven en el mapa. */
const SITIOS = LUGARES.filter((l) => l.nombre !== l.que).map((l) => ({ l, e: entrada(`${l.nombre} ${l.mas ?? ""}`) }));
const PUENTE = entrada("Aduana Puente Tancredo Neves Foz fila frontera");
const DE_TURNO = entrada("Farmacias turnos guardias 24 horas");
const PROBLEMAS = [...LISTA_TIPOS, ...CAPAS_FORO].map((capa) => ({ capa, e: entrada(capa === "control" ? "Control tránsito policial policía vehicular operativo" : nombreCapa(capa)) }));

/** Por qué barrios pasa una calle. */
function barriosDe(calle: string): string {
  const ids = [...new Set(CALLES.get(calle)!.flatMap((t) => [t[0], t[t.length - 1]]).map(([lat, lng]) => barrioDe({ lat, lng })?.nombre))].filter(Boolean);
  return ids.length > 2 ? `${ids.slice(0, 2).join(", ")} y otros` : ids.join(" y ");
}

const SEPARA = /\s(?:y|e|esq\.?|esquina|con|entre)(?:\s|$)|[/&]/i;

function esquinas(texto: string): Resultado[] {
  const corte = SEPARA.exec(texto);
  if (!corte) return [];
  const a = pedido(texto.slice(0, corte.index));
  const b = pedido(texto.slice(corte.index + corte[0].length));
  const va = (q: string[], n: string) => (q.length ? puntaje(q, NOMBRES.get(n)!) : 1);
  if (!a.length) return [];
  return LISTA_ESQUINAS.flatMap(({ nombres, punto }) => {
    const pares = nombres.flatMap((x) => nombres.flatMap((y) => {
      const [i, j] = [va(a, x), va(b, y)];
      return x !== y && i !== null && j !== null ? [{ x, y, n: i + j }] : [];
    }));
    const mejor = pares.sort((p, q) => p.n - q.n)[0];
    return mejor ? [{ ...mejor, punto }] : [];
  })
    .sort((p, q) => p.n - q.n || p.x.localeCompare(q.x, "es") || p.y.localeCompare(q.y, "es", { numeric: true }))
    .slice(0, 40)
    .map(({ x, y, punto }) => ({ tipo: "esquina", nombre: `${x} y ${y}`, detalle: barrioDe(punto)?.nombre ?? "", punto }));
}

function nombres(q: string[]): Resultado[] {
  const r: { n: number; largo: number; r: Resultado }[] = [];
  const sumar = (n: number | null, x: () => Resultado) => {
    if (n === null) return;
    const y = x();
    r.push({ n, largo: y.tipo === "calle" ? LARGOS.get(y.nombre)! : Infinity, r: y });
  };
  for (const { b, e } of ZONAS) sumar(puntaje(q, e), () => ({ tipo: "barrio", nombre: conBarrio(b), detalle: "Ver solo esta zona", id: b.id }));
  for (const [nombre, e] of NOMBRES) sumar(puntaje(q, e), () => ({ tipo: "calle", nombre, detalle: barriosDe(nombre) }));
  // Con una o dos letras coincidiría casi todo
  if (q.join("").length > 2) {
    sumar(puntaje(q, PUENTE), () => ({ tipo: "puente", nombre: "Aduana y puente a Foz", detalle: "Ver cuánto se tarda" }));
    // Primero esta: quien escribe "farmacia" suele querer la que atiende ahora
    if (puntaje(q, DE_TURNO) !== null) sumar(-1, () => ({ tipo: "turno", nombre: "Farmacia de turno", detalle: "Cuál atiende ahora" }));
    for (const { l, e } of SITIOS) sumar(puntaje(q, e), () => ({ tipo: "sitio", nombre: l.nombre, detalle: [!l.nombre.startsWith(l.que) && l.que, barrioPorId(l.barrio)?.nombre].filter(Boolean).join(", "), id: l.id }));
    for (const { capa, e } of PROBLEMAS) sumar(puntaje(q, e), () => ({ tipo: "capa", nombre: nombreCapa(capa), detalle: "Ver solo esto en el mapa", capa }));
  }
  return r.sort((a, b) => a.n - b.n || (a.largo === b.largo ? 0 : b.largo - a.largo) || a.r.nombre.localeCompare(b.r.nombre, "es", { numeric: true })).slice(0, 12).map((x) => x.r);
}

export function buscar(texto: string): Busqueda {
  const q = pedido(texto);
  const cruces = esquinas(texto);
  const directos = nombres(q);
  if (cruces.length || directos.length || q.length < 2 || !/^\d+$/.test(q[q.length - 1])) return { resultados: [...cruces, ...directos], sinAltura: false };
  const sin = nombres(q.slice(0, -1));
  return { resultados: sin, sinAltura: sin.length > 0 };
}
