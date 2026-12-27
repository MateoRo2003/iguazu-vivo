// Llena la página de demostración con datos inventados. Salen siempre iguales (mismo azar), así dos servidores muestran lo mismo.

import { createHash } from "node:crypto";
import { FORO_DEMO } from "@/datos/foro-demo";
import fotos from "@/datos/fotos-demo.json";
import { estado } from "./acciones";
import type { Almacen } from "./almacen";
import { AVISADOS, confirmados, type Caso } from "./avisar";
import { barrioDe, barrioPorId, BARRIOS, centroDeBarrio } from "./barrios";
import { cuadraDe, lugarDe, medioDe } from "./calles";
import { entidadDe, LISTA_ENTIDADES } from "./entidades";
import { comentar, elegirApodo, publicar, resolver, type Usuario } from "./foro";
import { LARGO } from "./fila";
import type { Punto } from "./geo";
import { CASOS, diaDe, horaDe, metricasDelMes, usoDelMes } from "./metricas";
import type { Cruce } from "./puente";
import type { ReporteGuardado } from "./reportes";
import { DIA, HORA, MIN, TIPOS, type Fila, type Reporte, type Sentido, type TipoReporte } from "./tipos";

/** Cada cuánto se ponen al día: los avisos vencen y la fila del puente envejece. */
const RENOVAR = 10 * MIN;
const DIAS = 180;
const DIAS_CRUCES = 90;

// ===== Azar repetible =====

function azar(semilla: string) {
  let a = createHash("sha256").update(semilla).digest().readUInt32LE();
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Azar = () => number;

/** Un id con forma de UUID, siempre el mismo para el mismo nombre. */
export function idDe(nombre: string): string {
  const h = createHash("sha256").update(`demo:${nombre}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function elegir<T extends string | number>(r: Azar, pesos: [T, number][]): T {
  let x = r() * pesos.reduce((s, [, p]) => s + p, 0);
  return (pesos.find(([, p]) => (x -= p) < 0) ?? pesos[pesos.length - 1])[0];
}
const entre = (r: Azar, a: number, b: number) => a + r() * (b - a);
const entero = (r: Azar, a: number, b: number) => Math.floor(entre(r, a, b + 1));

/** Un punto adentro del barrio. `calle`: el medio de una cuadra con nombre. */
function puntoEn(barrio: string, r: Azar, calle: boolean): Punto {
  const b = barrioPorId(barrio)!;
  const [lngs, lats] = [b.borde.map((p) => p[0]), b.borde.map((p) => p[1])];
  for (let i = 0; i < 500; i++) {
    const p = { lat: entre(r, Math.min(...lats), Math.max(...lats)), lng: entre(r, Math.min(...lngs), Math.max(...lngs)) };
    if (barrioDe(p)?.id !== barrio) continue;
    if (!calle) return p;
    const c = cuadraDe(p);
    const medio = c?.calle ? medioDe(c) : null;
    if (medio && barrioDe(medio)?.id === barrio && lugarDe(medio)) return medio;
  }
  return centroDeBarrio(b);
}

// ===== Lo que se ve ahora en el mapa =====

/** [problema, barrio, hace cuántos minutos, cuántos vecinos lo confirmaron] */
const AHORA: [TipoReporte, string, number, number][] = [
  ...[84, 81, 77, 70, 58, 41, 23].map((m, i): [TipoReporte, string, number, number] => ["luz", "villa-alta", m, [9, 6, 5, 4, 3, 1, 0][i]]),
  ...[190, 171, 150, 96, 45].map((m, i): [TipoReporte, string, number, number] => ["agua", "2000-hectareas", m, [7, 5, 2, 2, 0][i]]),
  ...[66, 52, 30].map((m, i): [TipoReporte, string, number, number] => ["agua", "primavera", m, [4, 1, 1][i]]),
  ["luz", "santa-rita", 35, 1],
  ["agua", "belen", 120, 2],
  ["accidente", "centro", 16, 5],
  ["lento", "centro", 8, 3],
  ["lento", "villa-nueva", 21, 2],
  ["control", "villa-florida", 26, 4],
  ["calle", "obrero", 330, 8],
  ["calle", "libertad", 640, 4],
  ["semaforo", "centro", 205, 6],
  ["inundacion", "santa-rosa", 95, 4],
  ["arbol", "1-de-mayo", 170, 3],
  ["bache", "las-orquideas", 5400, 11],
  ["bache", "villa-florida", 2900, 4],
  ["bache", "san-lucas", 7700, 6],
  ["bache", "hermoso", 1300, 2],
  ["bache", "industrial", 9800, 7],
  ["bache", "2000-hectareas", 4100, 9],
  ["bache", "union", 610, 1],
  ["alumbrado", "malvinas", 1500, 3],
  ["alumbrado", "villa-tacuara", 4300, 5],
  ["alumbrado", "bicentenario", 2600, 2],
  ["alumbrado", "nuevo-iguazu", 800, 1],
  ["basura", "almirante-brown", 700, 3],
  ["basura", "los-cedros", 1900, 5],
  ["basura", "comandante-andresito", 420, 1],
  ["basura", "altos-del-parana", 2500, 2],
];

/** El lugar de cada uno no cambia: se calcula una sola vez. */
let lugares: Omit<ReporteGuardado, "creado" | "id">[] | null = null;
/** Cambia cada día: si alguien avisa que uno ya no está, al otro día vuelve. */
const idAviso = (i: number, t: number) => idDe(`aviso:${i}:${diaDe(t)}`);
const enElMapa = () => (lugares ??= AHORA.map(([tipo, barrio], i) => {
  const { porBarrio } = TIPOS[tipo];
  const p = puntoEn(barrio, azar(`aviso:${i}`), !porBarrio);
  return { tipo, barrio, lat: Number(p.lat.toFixed(5)), lng: Number(p.lng.toFixed(5)), lugar: porBarrio ? null : lugarDe(p), quien: "demo" };
}));

async function ponerAvisos(db: Almacen, ahora: number) {
  await db.hdel("reportes", ...AHORA.map((_, i) => idAviso(i, ahora - DIA)));
  await Promise.all(enElMapa().flatMap((r, i) => {
    const id = idAviso(i, ahora);
    return [
      db.hset("reportes", id, { ...r, id, creado: ahora - AHORA[i][2] * MIN } satisfies ReporteGuardado),
      db.hset("votos", `${id}:si`, AHORA[i][3]),
    ];
  }));
}

// ===== Puente =====

const HORAS_PUENTE: [number, number][] = [2, 1, 1, 1, 2, 5, 9, 11, 10, 8, 7, 7, 7, 7, 8, 9, 10, 11, 11, 9, 7, 5, 4, 3].map((p, h) => [h, p]);

/** Minutos que se tarda, según la hora y si es fin de semana. */
function demora(sentido: Sentido, t: number): number {
  const h = horaDe(t);
  const pico = (centro: number, ancho: number) => Math.exp(-(((h - centro) / ancho) ** 2));
  const finde = [0, 6].includes(new Date(t - 3 * HORA).getUTCDay()) ? 1.35 : 1;
  return (sentido === "ida" ? 12 + 26 * pico(8, 2.5) + 16 * pico(16, 3) : 14 + 14 * pico(12, 3) + 38 * pico(19, 3)) * finde;
}

async function ponerPuente(db: Almacen, ahora: number) {
  const cruces: Cruce[] = [];
  for (let d = 0; d < DIAS_CRUCES; d++) {
    const dia = diaDe(ahora - d * DIA);
    const r = azar(`puente:${dia}`);
    for (let i = 0; i < 28; i++) {
      const sentido: Sentido = r() < 0.5 ? "ida" : "vuelta";
      const cruzo = Date.parse(`${dia}T03:00:00Z`) + (elegir(r, HORAS_PUENTE) + r()) * HORA;
      const tardo = Math.max(3, demora(sentido, cruzo) * entre(r, 0.7, 1.35)) * MIN;
      if (cruzo < ahora - 32 * MIN) cruces.push({ sentido, entro: Math.round(cruzo - tardo), cruzo: Math.round(cruzo) });
    }
  }
  const r = azar("puente:ahora");
  for (const sentido of ["ida", "vuelta"] as const) {
    const tarda = Math.max(9, demora(sentido, ahora));
    for (const hace of sentido === "ida" ? [2, 5, 8, 12, 17, 22, 27] : [3, 7, 11, 18, 25]) {
      const cruzo = ahora - hace * MIN;
      cruces.push({ sentido, entro: Math.round(cruzo - tarda * entre(r, 0.85, 1.15) * MIN), cruzo });
    }
    const fin = Math.min(LARGO[sentido], tarda * 20);
    // Los que siguen esperando entraron después que el último que ya cruzó
    for (let i = 0; i < (sentido === "ida" ? 6 : 8); i++)
      await db.hset("puente:fila", idDe(`fila:${sentido}:${i}`), { sentido, entro: Math.round(ahora - tarda * (0.1 + i * 0.09) * MIN), metros: Math.round(fin * (0.95 + i * 0.02)) } satisfies Fila);
  }
  await db.del("puente:cruces");
  for (const c of cruces.sort((a, b) => a.cruzo - b.cruzo)) await db.lpush("puente:cruces", c);
}

// ===== Métricas de los últimos meses =====

const TIPOS_PESO: [keyof typeof RESUELTO, number][] = [["luz", 22], ["agua", 17], ["lento", 14], ["bache", 12], ["basura", 9], ["alumbrado", 8], ["accidente", 6], ["calle", 5], ["arbol", 3], ["inundacion", 2], ["semaforo", 2]];
const HORAS_AVISO: [number, number][] = [2, 1, 1, 1, 1, 2, 5, 8, 8, 6, 6, 6, 7, 7, 6, 6, 7, 9, 11, 13, 13, 11, 7, 4].map((p, h) => [h, p]);
/** Con qué frecuencia alguien avisa que ya no está, y cuántos minutos pasaron. */
const RESUELTO: Record<Exclude<TipoReporte, "control">, [number, number]> = {
  luz: [0.8, 140], agua: [0.75, 270], accidente: [0.7, 45], lento: [0.5, 40], calle: [0.6, 620], semaforo: [0.6, 900],
  inundacion: [0.7, 210], arbol: [0.75, 380], bache: [0.3, 9000], alumbrado: [0.35, 5200], basura: [0.55, 2100],
};
const PESO_BARRIO: Record<string, number> = { "2000-hectareas": 14, centro: 12, "villa-alta": 10, obrero: 7, "1-de-mayo": 7, primavera: 6, "villa-nueva": 6, "santa-rosa": 6, "san-lucas": 5, libertad: 5, "600-hectareas": 4 };
const BARRIOS_PESO = BARRIOS.filter((b) => !b.id.startsWith("comunidad")).map((b): [string, number] => [b.id, PESO_BARRIO[b.id] ?? 2]);

async function ponerMetricas(db: Almacen, ahora: number, abiertos: Reporte[]) {
  const cuentas = new Map<string, Map<string, number>>();
  const sumar = (donde: (dia: string) => string, t: number, partes: string[], n = 1) => {
    if (t > ahora) return;
    const dia = diaDe(t);
    const m = cuentas.get(donde(dia)) ?? cuentas.set(donde(dia), new Map()).get(donde(dia))!;
    const k = [dia, ...partes].join("|");
    m.set(k, (m.get(k) ?? 0) + n);
  };
  const casos: Caso[] = [];

  for (let d = DIAS - 1; d >= 0; d--) {
    const dia = diaDe(ahora - d * DIA);
    const r = azar(`dia:${dia}`);
    const inicio = Date.parse(`${dia}T03:00:00Z`);
    // Cada mes la usa más gente, y cada tanto hay un día de tormenta
    const crece = 1 - d / DIAS;
    const tormenta = r() < 0.07 ? 1.9 : 1;
    const avisos = Math.round((10 + 26 * crece) * entre(r, 0.75, 1.25) * tormenta);
    for (let i = 0; i < avisos; i++) {
      const tipo = tormenta > 1 && r() < 0.4 ? "luz" : elegir(r, TIPOS_PESO);
      const barrio = elegir(r, BARRIOS_PESO);
      const t = inicio + (elegir(r, HORAS_AVISO) + r()) * HORA;
      const [seArregla, minutos] = RESUELTO[tipo];
      const [arreglado, tardo, votos, confirmado, vecinos] = [r() < seArregla, Math.round(minutos * entre(r, 0.4, 1.7)), entero(r, 1, 6), r() < 0.24, entero(r, 3, 14)];
      sumar(metricasDelMes, t, [tipo, barrio, "avisos"]);
      sumar(usoDelMes, t, ["hora", String(horaDe(t))]);
      sumar(usoDelMes, t, ["confirma", "si"], votos);
      if (arreglado) {
        sumar(metricasDelMes, t + tardo * MIN, [tipo, barrio, "resueltos"]);
        sumar(metricasDelMes, t + tardo * MIN, [tipo, barrio, "minutos"], tardo);
      }
      const entidad = entidadDe(tipo);
      const cuando = Math.round(t + 25 * MIN);
      if (!entidad || !confirmado || cuando > ahora) continue;
      sumar(metricasDelMes, cuando, [tipo, barrio, "casos"]);
      if (d < 8) {
        const { porBarrio } = TIPOS[tipo];
        const [caso] = confirmados([{ id: "", tipo, barrio, lugar: porBarrio ? null : lugarDe(puntoEn(barrio, r, true)), lat: 0, lng: 0, creado: Math.round(t), vence: 0, confirmaciones: vecinos - 1 }]);
        casos.push({ ...caso, punto: null, cuando, correo: "apagado" });
      }
    }
    // Lo de hoy, en proporción a la hora
    const parte = d ? 1 : (ahora - inicio) / DIA;
    const visitas = Math.round((160 + 780 * crece ** 1.3) * entre(r, 0.85, 1.15) * parte);
    const instaladas = Math.round(visitas * (0.1 + 0.22 * crece));
    sumar(usoDelMes, inicio, ["visita", "app"], instaladas);
    sumar(usoDelMes, inicio, ["visita", "web"], visitas - instaladas);
    for (const e of LISTA_ENTIDADES) sumar(usoDelMes, inicio, ["reclamo", e], Math.round(entero(r, 1, e === "municipalidad" ? 6 : 4) * (0.5 + crece) * parte));
  }

  // Lo que está abierto ahora también figura como confirmado, y así no se vuelve a anotar si alguien toca algo
  for (const { clave, ...c } of confirmados(abiertos)) {
    const cuando = Math.min(ahora, c.desde + 25 * MIN);
    await db.hset(AVISADOS, clave, cuando);
    if (ahora - cuando < 8 * DIA) casos.push({ ...c, cuando, correo: "apagado" });
  }
  await db.del(CASOS);
  for (const c of casos.sort((a, b) => a.cuando - b.cuando)) await db.lpush(CASOS, c);
  for (const [clave, m] of cuentas) {
    await db.del(clave);
    for (const [k, n] of m) await db.hset(clave, k, n);
  }
}

// ===== Foro =====

async function ponerForo(db: Almacen, ahora: number) {
  const apodos = [...new Set(FORO_DEMO.flatMap((p) => [p.de, ...(p.respuestas ?? []).map(([a]) => a)]).filter((a) => a != null))];
  const quien = (apodo: string | null | undefined, n: string): Usuario => ({ id: apodo ? `demo:${apodo}` : `demo:${n}`, admin: true });
  for (const a of apodos) await elegirApodo(db, quien(a, ""), a);
  // Del más viejo al más nuevo: así quedan ordenadas las listas
  for (const [i, p] of [...FORO_DEMO.entries()].sort(([, a], [, b]) => b.hace - a.hace)) {
    const creado = ahora - p.hace * HORA;
    const id = idDe(`post:${i}`);
    const u = quien(p.de, `post:${i}`);
    await publicar(db, u, {
      tema: p.tema, clase: p.clase, titulo: p.titulo, texto: p.texto, anonimo: !p.de,
      ...(p.barrio && { en: p.calle ? puntoEn(p.barrio, azar(`post:${i}`), true) : { barrio: p.barrio } }),
      ...(p.foto && { fotos: [fotos[p.foto]] }),
      ...(p.telefono && { telefono: "3757 000000" }),
    }, creado, id);
    const paso = (ahora - creado) / ((p.respuestas?.length ?? 0) + 2);
    for (const [j, [de, texto]] of (p.respuestas ?? []).entries())
      await comentar(db, quien(de, `post:${i}:${j}`), { post: id, texto, anonimo: !de }, Math.round(creado + Math.min(paso, (0.4 + j) * HORA) * (j + 1)));
    if (p.resuelto) await resolver(db, u, id, true);
  }
}

// ===== Todo junto =====

/** `primera`: el foro se carga una sola vez. Lo demás se rehace con la hora de ahora. */
export async function sembrar(db: Almacen, ahora: number, primera: boolean) {
  await Promise.all([ponerAvisos(db, ahora), ponerPuente(db, ahora), primera && ponerForo(db, ahora)]);
  const { reportes } = await estado(db, ahora);
  await ponerMetricas(db, ahora, reportes);
}

/** Una base en memoria que se llena sola la primera vez que se usa y se pone al día cada tanto. */
export function llenarSolo(db: Almacen): Almacen {
  let turno = 0;
  let listo: Promise<void> = Promise.resolve();
  const alDia = () => {
    const ahora = Date.now();
    if (ahora - turno >= RENOVAR) {
      const primera = !turno;
      turno = ahora;
      listo = listo.then(() => sembrar(db, ahora, primera));
    }
    return listo;
  };
  return Object.fromEntries(
    Object.entries(db).map(([nombre, hacer]) => [nombre, async (...datos: unknown[]) => {
      await alDia();
      return (hacer as (...d: unknown[]) => unknown)(...datos);
    }]),
  ) as unknown as Almacen;
}
