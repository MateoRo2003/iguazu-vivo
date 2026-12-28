// El fondo del mapa, dibujado por nosotros con datos de OpenStreetMap: tierra, agua, selva, calles y sus nombres.
// Acá no entra Leaflet: son cuentas y dibujo sobre un canvas, que se pueden probar sin navegador.

import datos from "@/datos/fondo-iguazu.json";
import zona from "@/datos/zona-iguazu.json";
import { BARRIOS, centroDeBarrio, hectareas } from "@/lib/barrios";
import { abreviar } from "@/lib/textos";

const TIERRA = "#eff1ee", AGUA = "#ccdeec", VERDE = "#dee9d9", CALLE = "#fff", BORDE = "#dde1dc";
/** Lo que no es Iguazú queda casi borrado, salvo los ríos, que ubican. */
const AFUERA = "rgb(255 255 255 / .82)", RIO_AFUERA = "rgb(204 222 236 / .5)", CONTORNO = "#6f7e76";

type Caja = [x0: number, y0: number, x1: number, y1: number];
/** Puntos x, y seguidos, en píxeles del mundo con zoom 0. Con otro zoom se multiplican por 2^zoom. */
interface Forma { p: Float64Array; caja: Caja }
/** Lo que entra en el canvas: la esquina de arriba a la izquierda en píxeles del mundo, y el tamaño, todo en píxeles de pantalla. */
export interface Vista { zoom: number; x: number; y: number; ancho: number; alto: number; dpr: number }

/** Algo que está encima del mapa y tapa lo de abajo. `r` en píxeles de pantalla. */
export interface Ocupado { lat: number; lng: number; r: number }

export function proyectar(lat: number, lng: number): [number, number] {
  const s = Math.sin((lat * Math.PI) / 180);
  return [(lng / 360 + 0.5) * 256, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256];
}

function forma(puntos: [number, number][]): Forma {
  const p = new Float64Array(puntos.length * 2);
  const caja: Caja = [Infinity, Infinity, -Infinity, -Infinity];
  puntos.forEach(([lat, lng], i) => {
    const [x, y] = proyectar(lat, lng);
    p[2 * i] = x;
    p[2 * i + 1] = y;
    caja[0] = Math.min(caja[0], x);
    caja[1] = Math.min(caja[1], y);
    caja[2] = Math.max(caja[2], x);
    caja[3] = Math.max(caja[3], y);
  });
  return { p, caja };
}

/** En el archivo van en cienmilésimas de grado, y cada punto es la diferencia con el anterior. */
export function abrir(l: number[]): [number, number][] {
  const r: [number, number][] = [];
  let lat = 0, lng = 0;
  for (let i = 0; i < l.length; i += 2) r.push([(lat += l[i]) / 1e5, (lng += l[i + 1]) / 1e5]);
  return r;
}
const formas = (ls: number[][]) => ls.map((l) => forma(abrir(l)));

const SELVA = [formas(datos.lejos), formas(datos.selva)];
const PLAZAS = formas(datos.plazas);
const RIOS = formas(datos.agua);
/** La misma zona que se usa para saber si un aviso es de Iguazú. */
const CIUDAD = forma(zona.map(([lng, lat]) => [lat, lng]));

/** 0: ruta. 1: avenida. 2: avenida chica. 3: subida o bajada de una ruta. 4: las demás. */
type Clase = 0 | 1 | 2 | 3 | 4;
interface Via extends Forma { clase: Clase }
const PRINCIPALES: Via[] = (datos.vias as [Clase, number[]][]).map(([clase, l]) => ({ ...forma(abrir(l)), clase }));

let CALLES: Via[] = [];
/** Una línea y cuánto se lleva andado en cada punto, con zoom 0. */
export interface Recorrido { p: Float64Array; s: Float64Array }
export function medir(p: Float64Array): Recorrido {
  const s = new Float64Array(p.length / 2);
  for (let i = 1; i < s.length; i++) s[i] = s[i - 1] + Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]);
  return { p, s };
}
/** Las que tienen nombre, cada una entera: sirven para escribirlo. */
let CON_NOMBRE: { texto: string; avenida: boolean; tramos: Recorrido[] }[] = [];

/** Une los tramos de una misma calle que se tocan en una punta. */
export function encadenar(tramos: number[][]): number[][] {
  const quedan = [...tramos], r: number[][] = [];
  const dado = (l: number[]) => l.reduce<number[]>((s, _, i) => (i % 2 ? s : [l[i], l[i + 1], ...s]), []);
  const pega = (a: number[], b: number[]) => a.at(-2) === b[0] && a.at(-1) === b[1];
  while (quedan.length) {
    let l = quedan.pop()!;
    for (let i = 0; i < quedan.length; i++) {
      const t = quedan[i], v = dado(t);
      const junta = pega(l, t) ? [...l, ...t.slice(2)] : pega(l, v) ? [...l, ...v.slice(2)] : pega(t, l) ? [...t, ...l.slice(2)] : pega(v, l) ? [...v, ...l.slice(2)] : null;
      if (!junta) continue;
      l = junta;
      quedan.splice(i, 1);
      i = -1;
    }
    r.push(l);
  }
  return r;
}

/** Las calles de la ciudad pesan: llegan después, y hasta entonces se ven las avenidas. */
export async function cargarCalles() {
  if (CALLES.length) return;
  const { default: d } = await import("@/datos/calles-iguazu.json");
  const calles = d.calles as [string | null, number[]][];
  const enPares = (c: number[]) => Array.from({ length: c.length / 2 }, (_, i): [number, number] => [c[2 * i], c[2 * i + 1]]);
  CALLES = calles.map(([nombre, c]) => ({ ...forma(enPares(c)), clase: nombre?.startsWith("Avenida") ? 2 : 4 }));
  const tramos = new Map<string, number[][]>();
  for (const [nombre, c] of calles) if (nombre) tramos.set(nombre, [...(tramos.get(nombre) ?? []), c]);
  CON_NOMBRE = [...tramos].map(([nombre, ts]) => ({
    texto: abreviar(nombre), avenida: /^(Avenida|Ruta)/.test(nombre), tramos: encadenar(ts).map((c) => medir(forma(enPares(c)).p)),
  }));
  rotulos.clear();
}

/** Ancho en píxeles con zoom 12, 13, 14… hasta 19. */
const ANCHOS: Record<Clase, number[]> = {
  0: [2.6, 3.6, 5.2, 8, 12, 18, 26, 38],
  1: [1.8, 2.8, 4.2, 7, 11, 16, 24, 34],
  2: [1, 1.8, 3, 5, 8.5, 13, 20, 30],
  3: [0.8, 1.6, 2.8, 4.5, 7, 11, 17, 26],
  4: [0.4, 0.8, 1.8, 3.2, 6, 10.5, 17, 26],
};
function ancho(clase: Clase, zoom: number): number {
  const a = ANCHOS[clase], z = Math.min(Math.max(zoom - 12, 0), a.length - 1), i = Math.floor(z);
  return a[i] + (z - i) * ((a[i + 1] ?? a[i]) - a[i]);
}

export function pintar(ctx: CanvasRenderingContext2D, v: Vista, letra: string, ocupado: Ocupado[], conBarrios = true) {
  const { zoom, dpr } = v;
  const k = 2 ** zoom * dpr, ox = v.x * dpr, oy = v.y * dpr, w = v.ancho * dpr, h = v.alto * dpr;
  const seVe = ({ caja: [x0, y0, x1, y1] }: Forma, m = 0) => x1 * k - ox > -m && x0 * k - ox < w + m && y1 * k - oy > -m && y0 * k - oy < h + m;

  /** Orillas y selva: curvas que pasan por el medio de cada lado, así no se ven las esquinas. */
  const curva = ({ p }: Forma) => {
    const n = p.length - 2; // el último es igual al primero
    const x = (i: number) => p[i % n] * k - ox, y = (i: number) => p[(i % n) + 1] * k - oy;
    ctx.moveTo((x(0) + x(2)) / 2, (y(0) + y(2)) / 2);
    for (let i = 2; i <= n; i += 2) ctx.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 2)) / 2, (y(i) + y(i + 2)) / 2);
    ctx.closePath();
  };
  /** Recta, con las esquinas apenas redondeadas. */
  const contorno = ({ p }: Forma) => {
    const n = p.length - 2;
    const x = (i: number) => p[i % n] * k - ox, y = (i: number) => p[(i % n) + 1] * k - oy;
    ctx.moveTo((x(0) + x(2)) / 2, (y(0) + y(2)) / 2);
    for (let i = 2; i <= n; i += 2) {
      const corte = (j: number) => Math.min(0.5, (10 * dpr) / (Math.hypot(x(j) - x(i), y(j) - y(i)) || 1));
      const a = corte(i - 2), b = corte(i + 2);
      ctx.lineTo(x(i) + (x(i - 2) - x(i)) * a, y(i) + (y(i - 2) - y(i)) * a);
      ctx.quadraticCurveTo(x(i), y(i), x(i) + (x(i + 2) - x(i)) * b, y(i) + (y(i + 2) - y(i)) * b);
    }
    ctx.closePath();
  };
  const recta = ({ p }: Forma) => {
    let ax = p[0] * k - ox, ay = p[1] * k - oy;
    ctx.moveTo(ax, ay);
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i] * k - ox, y = p[i + 1] * k - oy;
      // De lejos hay puntos que caen en el mismo píxel
      if (i < p.length - 2 && Math.abs(x - ax) + Math.abs(y - ay) < 1) continue;
      ctx.lineTo(x, y);
      ax = x;
      ay = y;
    }
  };

  ctx.fillStyle = TIERRA;
  ctx.fillRect(0, 0, w, h);
  ctx.lineJoin = ctx.lineCap = "round";
  for (const [color, grupo] of [[VERDE, SELVA[0]], [VERDE, SELVA[1]], [AGUA, RIOS]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const f of grupo) if (seVe(f)) curva(f);
    ctx.fill("evenodd");
  }
  ctx.fillStyle = VERDE;
  ctx.beginPath();
  for (const f of PLAZAS) if (seVe(f)) recta(f);
  ctx.fill();

  const vias = [...CALLES, ...PRINCIPALES].filter((f) => seVe(f, 40 * dpr));
  const pasada = (clases: Clase[], color: string, mas: number) => {
    for (const c of clases) {
      ctx.strokeStyle = color;
      ctx.lineWidth = (ancho(c, zoom) + mas) * dpr;
      ctx.beginPath();
      for (const f of vias) if (f.clase === c) recta(f);
      ctx.stroke();
    }
  };
  pasada(zoom >= 15 ? [4, 3, 2, 1, 0] : [3, 2, 1, 0], BORDE, zoom >= 15 ? 2 : 1.4);
  pasada([4, 3, 2, 1, 0], CALLE, 0);

  // El recorte
  ctx.beginPath();
  contorno(CIUDAD);
  ctx.rect(0, 0, w, h);
  ctx.fillStyle = AFUERA;
  ctx.fill("evenodd");
  // Adentro no cambia nada: el agua ya es de ese color
  ctx.fillStyle = RIO_AFUERA;
  ctx.beginPath();
  for (const f of RIOS) if (seVe(f)) curva(f);
  ctx.fill("evenodd");
  ctx.beginPath();
  contorno(CIUDAD);
  ctx.strokeStyle = CONTORNO;
  ctx.lineWidth = 1.6 * dpr;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const { texto, x, y, giro, clase } of rotular(zoom, ctx, letra, ocupado, conBarrios)) {
    if (x < v.x - 120 || y < v.y - 120 || x > v.x + v.ancho + 120 || y > v.y + v.alto + 120) continue;
    const { color, halo, letra: l } = ROTULOS[clase];
    ctx.setTransform(dpr * Math.cos(giro), dpr * Math.sin(giro), -dpr * Math.sin(giro), dpr * Math.cos(giro), (x - v.x) * dpr, (y - v.y) * dpr);
    ctx.font = `${l} ${letra}`;
    ctx.strokeStyle = halo;
    ctx.lineWidth = 3.5;
    ctx.strokeText(texto, 0, 1);
    ctx.fillStyle = color;
    ctx.fillText(texto, 0, 1);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// ===== Los nombres =====

const ROTULOS = {
  pais: { letra: "600 14px", color: "#98a29c", halo: "#fcfdfc" },
  rio: { letra: "italic 600 12.5px", color: "#3f7199", halo: "#e0ebf4" },
  selva: { letra: "600 12px", color: "#5f7d57", halo: VERDE },
  avenida: { letra: "600 12px", color: "#56615b", halo: CALLE },
  barrio: { letra: "700 12px", color: "#66716b", halo: TIERRA },
  calle: { letra: "400 12px", color: "#5b6660", halo: CALLE },
};
interface Rotulo { texto: string; x: number; y: number; giro: number; clase: keyof typeof ROTULOS }

/** Lo que no se mueve de su lugar. Los ríos van por su cauce. */
const FIJOS: [texto: string, clase: Rotulo["clase"], lat: number, lng: number][] = [
  ["Brasil", "pais", -25.5735, -54.5745], ["Paraguay", "pais", -25.597, -54.616], ["Selva Yryapú", "selva", -25.6055, -54.5475],
];
/** Dónde conviene que quede el nombre del río: a la vista al entrar. */
const MEJOR: Record<string, [lat: number, lng: number]> = { "Río Iguazú": [-25.5845, -54.5765], "Río Paraná": [-25.606, -54.5985] };
const CAUCES = (datos.cauces as [string, number[]][]).map(([nombre, l]) => ({ nombre, linea: medir(forma(abrir(l)).p) }));
/** De mayor a menor. `lado`: el de un cuadrado de la misma superficie, en píxeles con zoom 0. */
const NOMBRES_BARRIO = [...BARRIOS].sort((a, b) => hectareas(b) - hectareas(a)).map((b) => {
  const c = centroDeBarrio(b);
  return { texto: b.nombre, en: proyectar(c.lat, c.lng), lado: (Math.sqrt(hectareas(b)) * 100 * 256) / (40075016 * Math.cos((c.lat * Math.PI) / 180)) };
});

/**
 * Dónde escribir un nombre a lo largo de una línea: donde el texto entra casi derecho. `k` es la escala; `largo`, lo que ocupa el texto.
 * Devuelve varios lugares, del más derecho y más al medio al peor.
 */
export function lugaresPara({ p, s }: Recorrido, k: number, largo: number): { x: number; y: number; giro: number }[] {
  const n = s.length;
  const total = s[n - 1] * k;
  if (total < largo) return [];
  let i = 0;
  const en = (lejos: number) => {
    const d = lejos / k;
    while (i > 0 && s[i] > d) i--;
    while (i < n - 2 && s[i + 1] < d) i++;
    const t = (d - s[i]) / (s[i + 1] - s[i] || 1);
    return [(p[2 * i] + t * (p[2 * i + 2] - p[2 * i])) * k, (p[2 * i + 1] + t * (p[2 * i + 3] - p[2 * i + 1])) * k];
  };
  const r: { x: number; y: number; giro: number; costo: number }[] = [];
  // Uno cae justo en el medio
  const medio = (total - largo) / 2, paso = Math.max(12, medio / 30);
  for (let d = medio % paso; d <= total - largo + 0.01; d += paso) {
    const [ax, ay] = en(d), [mx, my] = en(d + largo / 2), [bx, by] = en(d + largo);
    const cuerda = Math.hypot(bx - ax, by - ay);
    const [x, y] = [(ax + bx) / 2, (ay + by) / 2];
    // Cuánto se aparta la calle del renglón, al medio y por el largo
    const curva = Math.hypot(mx - x, my - y) + (largo - cuerda);
    if (curva > 5) continue;
    let giro = Math.atan2(by - ay, bx - ax);
    if (giro > Math.PI / 2 + 0.01) giro -= Math.PI;
    if (giro < -Math.PI / 2 + 0.01) giro += Math.PI;
    r.push({ x: (x + mx) / 2, y: (y + my) / 2, giro, costo: curva * 12 + Math.abs(d + largo / 2 - total / 2) * 0.2 });
  }
  return r.sort((a, b) => a.costo - b.costo);
}

/** Con cada zoom entran distintos nombres. Se calculan para toda la ciudad: así no saltan de lugar al mover el mapa. */
const rotulos = new Map<string, Rotulo[]>();
/** Lo que ocupa cada texto no depende del zoom. */
const anchos = new Map<string, number>();
/** Cuando llega la letra de la app: lo medido antes era con otra. */
export function olvidarMedidas() {
  rotulos.clear();
  anchos.clear();
}
/** Lo ocupado se anota en una cuadrícula que arranca en esta esquina, afuera de todo lo que se dibuja. */
const ESQUINA = proyectar(-25.4, -54.8), CUADRO = 8;
export function rotular(zoom: number, ctx: Pick<CanvasRenderingContext2D, "font" | "measureText">, letra: string, ocupado: Ocupado[], conBarrios = true): Rotulo[] {
  const clave = `${zoom.toFixed(2)}|${letra}|${conBarrios}|${ocupado.map((o) => `${o.lat.toFixed(4)},${o.lng.toFixed(4)}`).join()}`;
  const hechos = rotulos.get(clave);
  if (hechos) return hechos;
  if (rotulos.size > 8) rotulos.clear();

  const k = 2 ** zoom;
  const r: Rotulo[] = [];
  const ox = ESQUINA[0] * k, oy = ESQUINA[1] * k;
  const lleno = new Set<number>();
  const columna = (x: number) => Math.floor((x - ox) / CUADRO), renglon = (y: number) => Math.floor((y - oy) / CUADRO);
  const llenar = (x: number, y: number, radio: number) => {
    for (let i = columna(x - radio); i <= columna(x + radio); i++) for (let j = renglon(y - radio); j <= renglon(y + radio); j++) lleno.add(i * 16384 + j);
  };
  const anchoDe = (texto: string, clase: Rotulo["clase"]) => {
    const cual = `${clase}|${letra}|${texto}`;
    let w = anchos.get(cual);
    if (w === undefined) {
      ctx.font = `${ROTULOS[clase].letra} ${letra}`;
      anchos.set(cual, (w = ctx.measureText(texto).width));
    }
    return w;
  };
  for (const o of ocupado) {
    const [x, y] = proyectar(o.lat, o.lng);
    llenar(x * k, y * k, o.r + 2);
  }
  const poner = (texto: string, clase: Rotulo["clase"], o: { x: number; y: number; giro: number }, largo: number) => {
    const dx = Math.cos(o.giro) * largo, dy = Math.sin(o.giro) * largo;
    const n = Math.max(1, Math.round(largo / 10));
    for (let i = 0; i <= n; i++) if (lleno.has(columna(o.x + dx * (i / n - 0.5)) * 16384 + renglon(o.y + dy * (i / n - 0.5)))) return false;
    for (let i = 0; i <= n; i++) llenar(o.x + dx * (i / n - 0.5), o.y + dy * (i / n - 0.5), 14);
    r.push({ texto, clase, x: o.x, y: o.y, giro: o.giro });
    return true;
  };
  /** El mismo nombre se repite cada tanto, si la calle es larga. */
  const seguir = (texto: string, clase: Rotulo["clase"], linea: Recorrido, cada: number, ya: { x: number; y: number }[], cerca?: [number, number]) => {
    const largo = anchoDe(texto, clase);
    const lugares = lugaresPara(linea, k, largo + 16);
    if (cerca) {
      const [x, y] = proyectar(...cerca).map((n) => n * k);
      lugares.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    }
    for (const o of lugares)
      if (ya.every((q) => Math.hypot(q.x - o.x, q.y - o.y) > cada) && poner(texto, clase, o, largo)) ya.push(o);
  };

  for (const [texto, clase, lat, lng] of FIJOS) {
    const [x, y] = proyectar(lat, lng);
    poner(texto, clase, { x: x * k, y: y * k, giro: 0 }, anchoDe(texto, clase));
  }
  for (const nombre of ["Río Iguazú", "Río Paraná"]) {
    const ya: { x: number; y: number }[] = [];
    for (const c of CAUCES) if (c.nombre === nombre) seguir(nombre, "rio", c.linea, 420, ya, MEJOR[nombre]);
  }
  const calles = (avenidas: boolean) => {
    for (const { texto, avenida, tramos } of CON_NOMBRE) {
      if (avenida !== avenidas) continue;
      const ya: { x: number; y: number }[] = [];
      for (const linea of tramos) seguir(texto, avenida ? "avenida" : "calle", linea, avenida ? 420 : 340, ya);
    }
  };
  if (zoom >= 14.6) calles(true);
  if (conBarrios && zoom >= 14 && zoom < 16.4)
    for (const { texto, en: [x, y], lado } of NOMBRES_BARRIO) {
      const largo = anchoDe(texto, "barrio");
      // Un barrio chico, de lejos, tiene el nombre más grande que el barrio
      if (lado * k > largo * 0.8) [0, 20, -20, 32, -32].some((baja) => poner(texto, "barrio", { x: x * k, y: y * k + baja, giro: 0 }, largo));
    }
  if (zoom >= 15.6) calles(false);
  rotulos.set(clave, r);
  return r;
}
