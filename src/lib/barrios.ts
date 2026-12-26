import datos from "@/datos/barrios-iguazu.json";
import { acercar, dentro, M_LAT, M_LNG, type Punto } from "./geo";

export interface Barrio {
  id: string;
  nombre: string;
  /** Contorno en [lng, lat]. */
  borde: number[][];
  /** Nadie publica su límite exacto: está dibujado a ojo. */
  aproximado: boolean;
}

export const BARRIOS: Barrio[] = datos.features.map((f) => ({
  id: f.id,
  nombre: f.properties.nombre,
  borde: f.geometry.coordinates[0],
  aproximado: f.properties.limite === "aproximado",
}));

const porId = new Map(BARRIOS.map((b) => [b.id, b]));
export const barrioPorId = (id: string | null) => (id ? (porId.get(id) ?? null) : null);

/** "Barrio Obrero", pero "Zona de Granjas" y "600 Hectáreas" van solos. */
export const conBarrio = ({ nombre }: Barrio) => (/^(Zona|Comunidad|\d+ Hect)/.test(nombre) ? nombre : `Barrio ${nombre}`);

/** Superficie en hectáreas. */
export function hectareas({ borde }: Barrio): number {
  const [lng0, lat0] = borde[0];
  const m = borde.map(([lng, lat]) => [(lng - lng0) * M_LNG, (lat - lat0) * M_LAT]);
  const doble = m.reduce((s, [x, y], i) => {
    const [x2, y2] = m[(i + 1) % m.length];
    return s + x * y2 - x2 * y;
  }, 0);
  return Math.abs(doble) / 20_000;
}

/** Con qué barrios se toca cada uno, o cuáles tiene adentro. */
export function vecinos(barrios: Barrio[] = BARRIOS): Map<string, Set<string>> {
  const MARGEN = 60; // metros: entre dos barrios suele quedar una calle
  const datos = barrios.map((b) => {
    const [lngs, lats] = [b.borde.map((p) => p[0]), b.borde.map((p) => p[1])];
    return { id: b.id, borde: b.borde, ps: b.borde.map(([lng, lat]) => ({ lat, lng })), caja: [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)] };
  });
  type Dato = (typeof datos)[number];
  const lejos = ({ caja: a }: Dato, { caja: b }: Dato) =>
    a[0] - b[2] > MARGEN / M_LNG || b[0] - a[2] > MARGEN / M_LNG || a[1] - b[3] > MARGEN / M_LAT || b[1] - a[3] > MARGEN / M_LAT;
  const toca = (a: Dato, b: Dato) => a.ps.some((p) => dentro(p, b.borde) || b.ps.some((q, i) => acercar(p, q, b.ps[(i + 1) % b.ps.length]).metros < MARGEN));
  const r = new Map(barrios.map((b) => [b.id, new Set<string>()]));
  datos.forEach((a, i) => datos.slice(i + 1).forEach((b) => {
    if (lejos(a, b) || !(toca(a, b) || toca(b, a))) return;
    r.get(a.id)!.add(b.id);
    r.get(b.id)!.add(a.id);
  }));
  return r;
}

const COLORES = 6;
/** Un color de 0 a 5 para cada barrio, distinto al de los que tiene pegados. Primero los que tienen más vecinos. */
export function colorear(barrios: Barrio[] = BARRIOS): Map<string, number> {
  const color = new Map<string, number>();
  const veces = Array<number>(COLORES).fill(0);
  for (const [id, cerca] of [...vecinos(barrios)].sort((a, b) => b[1].size - a[1].size)) {
    const usados = [...cerca].map((v) => color.get(v));
    const todos = veces.map((_, c) => c);
    const libres = todos.filter((c) => !usados.includes(c));
    const c = (libres.length ? libres : todos).sort((x, y) => veces[x] - veces[y])[0];
    veces[c]++;
    color.set(id, c);
  }
  return color;
}

/** Un punto adentro del barrio, lo más al medio posible. */
export function centroDeBarrio({ borde }: Barrio): Punto {
  let area = 0, x = 0, y = 0;
  const [x0, y0] = borde[0]; // cuentas cerca de cero: con las coordenadas enteras se pierde precisión
  for (let i = 0; i < borde.length; i++) {
    const [x1, y1] = [borde[i][0] - x0, borde[i][1] - y0];
    const [x2, y2] = [borde[(i + 1) % borde.length][0] - x0, borde[(i + 1) % borde.length][1] - y0];
    const c = x1 * y2 - x2 * y1;
    area += c;
    x += (x1 + x2) * c;
    y += (y1 + y2) * c;
  }
  const centro = { lat: y0 + y / (3 * area), lng: x0 + x / (3 * area) };
  if (dentro(centro, borde)) return centro;
  // Barrio con forma de L: el vértice más cercano al centro
  const [lng, lat] = [...borde].sort((a, b) => Math.hypot(a[0] - centro.lng, a[1] - centro.lat) - Math.hypot(b[0] - centro.lng, b[1] - centro.lat))[0];
  return { lat, lng };
}

/** El orden del archivo importa: los barrios van antes que las zonas grandes, y gana el primero. */
export const barrioDe = (p: Punto) => BARRIOS.find((b) => dentro(p, b.borde)) ?? null;
