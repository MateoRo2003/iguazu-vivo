// Calles de Iguazú: qué cuadra está más cerca de un punto. La usan el servidor y el mapa.
// En el navegador se carga aparte (import dinámico), porque los datos pesan.

import datos from "@/datos/calles-iguazu.json";
import zona from "@/datos/zona-iguazu.json";
import { acercar, dentro, distancia, type Punto } from "./geo";

type Tramo = { nombre: string | null; puntos: Punto[] };
type Par = [number, number];

export interface Cuadra {
  /** null si la calle no tiene nombre cargado. */
  calle: string | null;
  /** Calles que la cruzan en cada punta. */
  entre: string[];
  puntos: Par[];
  /** El punto pedido, corrido hasta la calle. */
  punto: Punto;
}

export const enIguazu = (p: Punto) => dentro(p, zona);

const clave = (p: Punto) => `${p.lat},${p.lng}`;

const TRAMOS: Tramo[] = (datos.calles as [string | null, number[]][]).map(([nombre, c]) => ({
  nombre,
  puntos: Array.from({ length: c.length / 2 }, (_, i) => ({ lat: c[2 * i], lng: c[2 * i + 1] })),
}));

/** Nombres de las calles que se juntan en cada esquina. */
const ESQUINAS = new Map((datos.esquinas as [number, number, string[]][]).map(([lat, lng, n]) => [clave({ lat, lng }), n]));

/** Una misma calle viene en varios tramos: se unen por la punta. */
const PUNTAS = new Map<string, Tramo[]>();
for (const t of TRAMOS)
  if (t.nombre)
    for (const p of [t.puntos[0], t.puntos[t.puntos.length - 1]]) {
      const k = `${t.nombre}|${clave(p)}`;
      PUNTAS.set(k, [...(PUNTAS.get(k) ?? []), t]);
    }

/** Las calles con nombre y sus tramos, para buscarlas y pintarlas enteras. */
export const CALLES = new Map<string, Par[][]>();
for (const { nombre, puntos } of TRAMOS)
  if (nombre) CALLES.set(nombre, [...(CALLES.get(nombre) ?? []), puntos.map((p): Par => [p.lat, p.lng])]);

/** Cuántas calles con nombre pasan por adentro de un contorno. */
export const callesEn = (borde: number[][]) =>
  [...CALLES.values()].filter((tramos) => tramos.some((t) => t.some(([lat, lng]) => dentro({ lat, lng }, borde)))).length;

export interface Esquina {
  nombres: string[];
  punto: Punto;
}
/** Las avenidas de dos manos dan dos cruces casi pegados: queda uno. */
export const LISTA_ESQUINAS: Esquina[] = [];
{
  const vistas = new Map<string, Punto[]>();
  for (const [k, nombres] of ESQUINAS) {
    if (nombres.length < 2) continue;
    const [lat, lng] = k.split(",").map(Number);
    const id = [...nombres].sort().join("|");
    const otras = vistas.get(id) ?? [];
    if (otras.some((o) => distancia(o, { lat, lng }) < 150)) continue;
    vistas.set(id, [...otras, { lat, lng }]);
    LISTA_ESQUINAS.push({ nombres, punto: { lat, lng } });
  }
}

/** Con qué calles se cruza una, para elegir la esquina. */
export const esquinasDe = (calle: string) =>
  LISTA_ESQUINAS.filter((e) => e.nombres.includes(calle))
    .flatMap((e) => e.nombres.filter((n) => n !== calle).map((con) => ({ con, punto: e.punto })))
    .sort((a, b) => a.con.localeCompare(b.con, "es", { numeric: true }));

/** Camina desde un vértice hasta la próxima esquina. */
function caminar(tramo: Tramo, desde: number, paso: 1 | -1): { puntos: Punto[]; cruza: string | null } {
  const puntos: Punto[] = [];
  const vistos = new Set([tramo]);
  for (let t = tramo, i = desde, s = paso; ; i += s) {
    const p = t.puntos[i];
    if (!p) return { puntos, cruza: null };
    puntos.push(p);
    const nombres = ESQUINAS.get(clave(p));
    if (nombres) return { puntos, cruza: nombres.find((n) => n !== t.nombre) ?? null };
    if (i !== 0 && i !== t.puntos.length - 1) continue;
    if (i === (s === 1 ? 0 : t.puntos.length - 1)) continue; // recién empieza este tramo
    const sigue = PUNTAS.get(`${t.nombre}|${clave(p)}`)?.find((x) => !vistos.has(x));
    if (!sigue) return { puntos, cruza: null };
    vistos.add(sigue);
    t = sigue;
    s = clave(sigue.puntos[0]) === clave(p) ? 1 : -1;
    i = s === 1 ? 0 : sigue.puntos.length - 1;
  }
}

export function cuadraDe(p: Punto, max = 60): Cuadra | null {
  let mejor: { t: Tramo; i: number; punto: Punto } | null = null;
  let d = max;
  for (const t of TRAMOS)
    for (let i = 0; i + 1 < t.puntos.length; i++) {
      const a = acercar(p, t.puntos[i], t.puntos[i + 1]);
      if (a.metros < d) [d, mejor] = [a.metros, { t, i, punto: a.punto }];
    }
  if (!mejor) return null;
  const { t, i, punto } = mejor;
  const atras = caminar(t, i, -1);
  const adelante = caminar(t, i + 1, 1);
  return {
    calle: t.nombre,
    entre: [...new Set([atras.cruza, adelante.cruza].filter((x): x is string => Boolean(x)))],
    puntos: [...atras.puntos.reverse(), punto, ...adelante.puntos].map((q) => [q.lat, q.lng]),
    punto,
  };
}

export function nombreCuadra({ calle, entre }: Cuadra): string | null {
  if (!calle) return entre.length ? `una calle que sale a ${entre[0]}` : null;
  return entre.length === 2 ? `${calle}, entre ${entre[0]} y ${entre[1]}` : entre.length ? `${calle}, cerca de ${entre[0]}` : calle;
}

/** El medio de la cuadra: sirve para nombrarla con un solo punto, toquen donde la toquen. */
export function medioDe({ puntos }: Cuadra): Punto {
  const ps = puntos.map(([lat, lng]) => ({ lat, lng }));
  const largos = ps.slice(1).map((p, i) => distancia(ps[i], p));
  let falta = largos.reduce((a, b) => a + b, 0) / 2;
  const i = largos.findIndex((l) => (falta -= l) <= 0);
  if (i < 0) return ps[0];
  const t = largos[i] ? 1 + falta / largos[i] : 0;
  return { lat: ps[i].lat + t * (ps[i + 1].lat - ps[i].lat), lng: ps[i].lng + t * (ps[i + 1].lng - ps[i].lng) };
}

const EN_LA_ESQUINA = 18;

/** "San Martín y Brasil" si está en la esquina; si no, la cuadra. */
export function lugarDe(p: Punto, max = EN_LA_ESQUINA): string | null {
  let mejor: string[] | null = null;
  let d = max;
  for (const [k, nombres] of ESQUINAS) {
    if (nombres.length < 2) continue;
    const [lat, lng] = k.split(",").map(Number);
    const x = distancia(p, { lat, lng });
    if (x < d) [d, mejor] = [x, nombres];
  }
  if (mejor) return `${mejor[0]} y ${mejor[1]}`;
  const c = cuadraDe(p);
  return c && nombreCuadra(c);
}
