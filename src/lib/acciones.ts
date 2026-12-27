// Lo que se puede hacer en la página. Las rutas de la API solo validan y llaman acá.

import type { Almacen } from "./almacen";
import { Aviso } from "./aviso";
import { barrioDe } from "./barrios";
import { LARGO } from "./fila";
import { distancia, type Punto } from "./geo";
import { enIguazu, lugarDe } from "./calles";
import { anotarAviso, anotarResuelto, anotarUso } from "./metricas";
import { DESCANSO, MAX_FILA, MIN_CRUCE, PARA_MARCAR, resumir, type Cruce } from "./puente";
import { venceEn, vigentes, type ReporteGuardado, type Votos } from "./reportes";
import { DIA, MIN, TIPOS, type Estado, type Fila, type Sentido, type TipoReporte } from "./tipos";

export interface Persona {
  /** Identificador al azar guardado en una cookie. */
  dispositivo: string;
  /** Huella de la IP, no la IP. */
  red: string;
}

const K = { reportes: "reportes", votos: "votos", fila: "puente:fila", cruces: "puente:cruces" };

const POR_HORA = { reporte: [8, 40], voto: [40, 200], puente: [12, 120] } as const;
/** Mismo accidente o misma calle cortada: a menos de esta distancia se suma al que ya está. */
const MISMO_LUGAR = 100;
/** Sacar lo propio enseguida es arrepentirse, no que se haya arreglado. */
const ARREPENTIRSE = 10 * MIN;

/** Límite por dispositivo y, más amplio, por red: con datos móviles mucha gente comparte la misma IP. */
async function limitar(db: Almacen, p: Persona, accion: keyof typeof POR_HORA) {
  const [porDispositivo, porRed] = POR_HORA[accion];
  const [a, b] = await Promise.all([
    db.contar(`limite:${accion}:d:${p.dispositivo}`, 3600),
    db.contar(`limite:${accion}:r:${p.red}`, 3600),
  ]);
  if (a > porDispositivo || b > porRed) throw new Aviso("Hiciste muchas acciones seguidas. Probá de nuevo en un rato.", 429);
}

export async function estado(db: Almacen, ahora = Date.now()): Promise<Estado> {
  const [reportes, votos, filas, cruces] = await Promise.all([
    db.hgetall<ReporteGuardado>(K.reportes),
    db.hgetall<number>(K.votos),
    db.hgetall<Fila>(K.fila),
    db.lrange<Cruce>(K.cruces, 0, 199),
  ]);

  const todos = Object.values(reportes);
  const viejos = todos.filter((r) => venceEn(r, votos) <= ahora).map((r) => r.id);
  const filasViejas = Object.keys(filas).filter((d) => ahora - filas[d].entro >= MAX_FILA);
  await Promise.all([
    viejos.length ? db.hdel(K.reportes, ...viejos) : 0,
    viejos.length ? db.hdel(K.votos, ...viejos.flatMap((id) => [`${id}:si`, `${id}:no`, `${id}:vence`, `${id}:resuelto`])) : 0,
    filasViejas.length ? db.hdel(K.fila, ...filasViejas) : 0,
  ]);

  const enFila = Object.values(filas);
  return {
    ahora,
    puente: { ida: resumir("ida", cruces, enFila, ahora), vuelta: resumir("vuelta", cruces, enFila, ahora) },
    reportes: vigentes(todos, votos, ahora),
  };
}

// ===== Puente =====

const pasoDe = (p: Persona, s: Sentido) => `puente:paso:${s}:${p.dispositivo}`;

export async function entrarFila(db: Almacen, p: Persona, sentido: Sentido, ahora = Date.now()): Promise<Fila> {
  await limitar(db, p, "puente");
  if (await db.tomar(pasoDe(p, sentido))) throw new Aviso("Ya cruzaste para ese lado hace menos de una hora. Cada teléfono cuenta una vez por hora.", 409);
  const fila: Fila = { sentido, entro: ahora };
  await db.hset(K.fila, p.dispositivo, fila);
  return fila;
}

export async function cruzar(db: Almacen, p: Persona, ahora = Date.now()): Promise<{ tardo: number }> {
  const fila = await db.hget<Fila>(K.fila, p.dispositivo);
  if (!fila || ahora - fila.entro >= MAX_FILA) throw new Aviso("No figurás en la fila. Tocá “Entré a la fila” la próxima vez.", 409);
  const tardo = ahora - fila.entro;
  if (tardo < MIN_CRUCE) throw new Aviso("Recién entraste a la fila. Si fue un error, tocá “Me salí”.", 409);
  // Si tocó dos veces, solo el primero borra la fila y guarda el cruce
  if ((await db.hdel(K.fila, p.dispositivo)) === 1) {
    const cruce: Cruce = { sentido: fila.sentido, entro: fila.entro, cruzo: ahora, ...(fila.metros !== undefined && { metros: fila.metros }) };
    await db.guardar(pasoDe(p, fila.sentido), "si", DESCANSO / 1000);
    await db.lpush(K.cruces, cruce); // sin vencimiento: es la base del historial de la etapa 3
  }
  return { tardo };
}

/** Quien recién entra marca dónde termina la fila. Llegan los metros hasta el control, no dónde está la persona. */
export async function marcarCola(db: Almacen, p: Persona, metros: number, ahora = Date.now()): Promise<Fila> {
  await limitar(db, p, "puente");
  const fila = await db.hget<Fila>(K.fila, p.dispositivo);
  if (!fila || ahora - fila.entro >= MAX_FILA) throw new Aviso("No figurás en la fila. Tocá “Estoy en la fila” primero.", 409);
  if (ahora - fila.entro >= PARA_MARCAR) throw new Aviso("Ya avanzaste: el final de la fila lo marca quien recién entra.", 400);
  if (metros > LARGO[fila.sentido]) throw new Aviso("Ese punto queda fuera del camino al puente.");
  const marcada: Fila = { ...fila, metros };
  await db.hset(K.fila, p.dispositivo, marcada);
  return marcada;
}

export async function salirFila(db: Almacen, p: Persona) {
  await db.hdel(K.fila, p.dispositivo);
}

/** Los cruces guardados desde un momento, del más nuevo al más viejo. */
export async function crucesDesde(db: Almacen, desde: number): Promise<Cruce[]> {
  return (await db.lrange<Cruce>(K.cruces, 0, 2999)).filter((c) => c.cruzo >= desde);
}

// ===== Visitas y reclamos: solo se cuentan =====

/** El navegador avisa una vez por día. No se guarda quién. Con el tope por red nadie infla los números. */
export async function contarVisita(db: Almacen, red: string, instalada: boolean, ahora = Date.now()) {
  if ((await db.contar(`limite:visita:${red}`, DIA / 1000)) <= 100) await anotarUso(db, "visita", instalada ? "app" : "web", ahora);
}
/** Un reclamo que la persona manda desde su correo o su WhatsApp. */
export async function contarReclamo(db: Almacen, red: string, entidad: string, ahora = Date.now()) {
  if ((await db.contar(`limite:reclamo-propio:${red}`, DIA / 1000)) <= 30) await anotarUso(db, "reclamo", entidad, ahora);
}

// ===== Reportes =====

export type Resultado = { id: string; que: "nuevo" | "sumado" | "repetido" };

export async function reportar(db: Almacen, p: Persona, tipo: TipoReporte, punto: Punto, ahora = Date.now()): Promise<Resultado> {
  if (!enIguazu(punto)) throw new Aviso("Ese punto queda fuera de Puerto Iguazú.");
  await limitar(db, p, "reporte");

  const barrio = barrioDe(punto)?.id ?? null;
  const [guardados, votos] = await Promise.all([db.hgetall<ReporteGuardado>(K.reportes), db.hgetall<number>(K.votos)]);
  const activos = new Set(vigentes(Object.values(guardados), votos, ahora).map((r) => r.id));
  const iguales = Object.values(guardados).filter((r) => r.tipo === tipo && activos.has(r.id));

  if (TIPOS[tipo].porBarrio) {
    // Una persona cuenta una sola vez por barrio
    const mio = iguales.find((r) => r.quien === p.dispositivo && (barrio ? r.barrio === barrio : distancia(r, punto) < 500));
    if (mio) return { id: mio.id, que: "repetido" };
  } else {
    const cerca = iguales
      .filter((r) => distancia(r, punto) < MISMO_LUGAR)
      .sort((a, b) => distancia(a, punto) - distancia(b, punto))[0];
    if (cerca) return { id: cerca.id, que: (await sumarVoto(db, p, cerca, "si", votos, ahora)) ? "sumado" : "repetido" };
  }

  const nuevo: ReporteGuardado = {
    id: crypto.randomUUID(),
    tipo,
    lat: Number(punto.lat.toFixed(5)),
    lng: Number(punto.lng.toFixed(5)),
    barrio,
    lugar: TIPOS[tipo].porBarrio ? null : lugarDe(punto),
    creado: ahora,
    quien: p.dispositivo,
  };
  await Promise.all([db.hset(K.reportes, nuevo.id, nuevo), anotarAviso(db, nuevo, ahora)]);
  return { id: nuevo.id, que: "nuevo" };
}

export type Voto = "si" | "no";

async function sumarVoto(db: Almacen, p: Persona, r: ReporteGuardado, voto: Voto, votos: Votos, ahora: number): Promise<boolean> {
  if (r.quien === p.dispositivo) {
    if (voto === "si") return false; // nadie confirma lo suyo
    const [sacado] = await Promise.all([
      db.hdel(K.reportes, r.id), // pero sí puede sacarlo
      db.hdel(K.votos, `${r.id}:si`, `${r.id}:no`, `${r.id}:vence`),
    ]);
    if (sacado) await (ahora - r.creado < ARREPENTIRSE ? anotarAviso(db, r, r.creado, -1) : anotarResuelto(db, r, ahora));
    return true;
  }
  if (!(await db.sadd(`voto:${r.id}:${voto}`, p.dispositivo, 30 * 24 * 3600))) return false;
  await Promise.all([db.hincrby(K.votos, `${r.id}:${voto}`, 1), anotarUso(db, "confirma", voto, ahora)]);
  if (voto === "si") await db.hset(K.votos, `${r.id}:vence`, Math.max(venceEn(r, votos), ahora + TIPOS[r.tipo].dura));
  return true;
}

/** Vota uno o varios reportes (un barrio entero). Devuelve cuántos votos contaron. */
export async function votar(db: Almacen, p: Persona, ids: string[], voto: Voto, ahora = Date.now()): Promise<number> {
  await limitar(db, p, "voto");
  const [guardados, votos] = await Promise.all([db.hgetall<ReporteGuardado>(K.reportes), db.hgetall<number>(K.votos)]);
  const activos = new Set(vigentes(Object.values(guardados), votos, ahora).map((r) => r.id));
  const elegidos = [...new Set(ids)].filter((id) => activos.has(id)).map((id) => guardados[id]);
  if (!elegidos.length) throw new Aviso("Ese reporte ya no está.", 404);
  const r = await Promise.all(elegidos.map((e) => sumarVoto(db, p, e, voto, votos, ahora)));
  if (voto === "no") {
    const siguen = new Set(vigentes(Object.values(guardados), await db.hgetall<number>(K.votos), ahora).map((x) => x.id));
    const bajados = elegidos.filter((e) => e.quien !== p.dispositivo && !siguen.has(e.id));
    await Promise.all(bajados.map(async (e) => (await db.hsetnx(K.votos, `${e.id}:resuelto`, 1)) && anotarResuelto(db, e, ahora)));
  }
  return r.filter(Boolean).length;
}
