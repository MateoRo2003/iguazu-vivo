// Guardado: Upstash Redis en producción, memoria en desarrollo (se pierde al reiniciar).

import { Redis } from "@upstash/redis";
import { conPrefijo, juntar } from "./juntar";
import { DEMO } from "./modo";

export interface Almacen {
  hgetall<T>(clave: string): Promise<Record<string, T>>;
  hget<T>(clave: string, campo: string): Promise<T | null>;
  hmget<T>(clave: string, campos: string[]): Promise<(T | null)[]>;
  hset(clave: string, campo: string, valor: unknown): Promise<void>;
  /** true si el campo no existía. */
  hsetnx(clave: string, campo: string, valor: unknown): Promise<boolean>;
  /** Devuelve cuántos campos borró: sirve para que una acción se haga una sola vez. */
  hdel(clave: string, ...campos: string[]): Promise<number>;
  hincrby(clave: string, campo: string, suma: number): Promise<number>;
  lpush(clave: string, valor: unknown): Promise<void>;
  lrange<T>(clave: string, desde: number, hasta: number): Promise<T[]>;
  lrem(clave: string, valor: string): Promise<void>;
  del(clave: string): Promise<void>;
  /** Un valor suelto que se borra solo a los `segundos`. */
  guardar(clave: string, valor: string, segundos: number): Promise<void>;
  tomar(clave: string): Promise<string | null>;
  /** true si no estaba. */
  sadd(clave: string, valor: string, segundos: number): Promise<boolean>;
  /** Suma uno y devuelve el total. El contador se borra a los `segundos` del primer uso. */
  contar(clave: string, segundos: number): Promise<number>;
}

function redis(): Almacen | null {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  const r = new Redis({ url, token });
  // Al leer, Upstash convierte lo que parece un número: un teléfono o un apodo "1234". Entre comillas vuelve igual.
  const v = (x: unknown) => (typeof x === "string" ? JSON.stringify(x) : x);
  return {
    hgetall: async <T>(c: string) => ((await r.hgetall(c)) ?? {}) as Record<string, T>,
    hget: (c, k) => r.hget(c, k),
    hmget: async <T>(c: string, ks: string[]) => {
      const h = await r.hmget<Record<string, T | null>>(c, ...ks);
      return ks.map((k) => h?.[k] ?? null);
    },
    hset: async (c, k, x) => void (await r.hset(c, { [k]: v(x) })),
    hsetnx: async (c, k, x) => (await r.hsetnx(c, k, v(x))) === 1,
    hdel: (c, ...k) => r.hdel(c, ...k),
    hincrby: (c, k, n) => r.hincrby(c, k, n),
    lpush: async (c, x) => void (await r.lpush(c, v(x))),
    lrange: (c, a, b) => r.lrange(c, a, b),
    lrem: async (c, x) => void (await r.lrem(c, 0, v(x))),
    del: async (c) => void (await r.del(c)),
    guardar: async (c, x, s) => void (await r.set(c, v(x), { ex: s })),
    tomar: (c) => r.get<string>(c),
    sadd: async (c, v, s) => {
      const [n] = await r.multi().sadd(c, v).expire(c, s).exec<[number, number]>();
      return n === 1;
    },
    contar: async (c, s) => {
      const [n] = await r.multi().incr(c).expire(c, s, "NX").exec<[number, number]>();
      return n;
    },
  };
}

export function memoria(): Almacen {
  const hashes = new Map<string, Map<string, unknown>>();
  const listas = new Map<string, unknown[]>();
  const sueltos = new Map<string, { hasta: number; valor: string }>();
  const vencen = new Map<string, { hasta: number; valores: Set<string>; n: number }>();
  const hash = (c: string) => hashes.get(c) ?? hashes.set(c, new Map()).get(c)!;
  const temporal = (c: string, s: number) => {
    const t = vencen.get(c);
    if (t && t.hasta > Date.now()) return t;
    const nuevo = { hasta: Date.now() + s * 1000, valores: new Set<string>(), n: 0 };
    vencen.set(c, nuevo);
    return nuevo;
  };
  return {
    hgetall: async <T>(c: string) => structuredClone(Object.fromEntries(hash(c))) as Record<string, T>,
    hget: async <T>(c: string, k: string) => (structuredClone(hash(c).get(k)) as T) ?? null,
    hmget: async <T>(c: string, ks: string[]) => ks.map((k) => (structuredClone(hash(c).get(k)) as T) ?? null),
    hset: async (c, k, v) => void hash(c).set(k, structuredClone(v)),
    hsetnx: async (c, k, v) => !hash(c).has(k) && Boolean(hash(c).set(k, structuredClone(v))),
    hdel: async (c, ...ks) => ks.filter((k) => hash(c).delete(k)).length,
    hincrby: async (c, k, n) => {
      const v = ((hash(c).get(k) as number) ?? 0) + n;
      hash(c).set(k, v);
      return v;
    },
    lpush: async (c, v) => void listas.set(c, [structuredClone(v), ...(listas.get(c) ?? [])]),
    lrange: async <T>(c: string, a: number, b: number) => structuredClone((listas.get(c) ?? []).slice(a, b + 1)) as T[],
    lrem: async (c, v) => void listas.set(c, (listas.get(c) ?? []).filter((x) => x !== v)),
    del: async (c) => void (hashes.delete(c), listas.delete(c), sueltos.delete(c)),
    guardar: async (c, valor, s) => void sueltos.set(c, { hasta: Date.now() + s * 1000, valor }),
    tomar: async (c) => {
      const x = sueltos.get(c);
      return x && x.hasta > Date.now() ? x.valor : null;
    },
    sadd: async (c, v, s) => {
      const t = temporal(c, s);
      if (t.valores.has(v)) return false;
      t.valores.add(v);
      return true;
    },
    contar: async (c, s) => ++temporal(c, s).n,
  };
}

const g = globalThis as unknown as { __almacenIguazu?: Almacen; __mezclaIguazu?: Almacen };

/** Los datos de prueba, en memoria. Se cargan aparte, para no sumarle peso a la página normal. */
function demostracion(): Almacen {
  const m = memoria();
  let lleno: Promise<Almacen> | undefined;
  const con = () => (lleno ??= import("./demo").then((d) => d.llenarSolo(m)));
  return Object.fromEntries(
    Object.keys(m).map((k) => [k, async (...datos: unknown[]) => ((await con()) as unknown as Record<string, (...d: unknown[]) => unknown>)[k](...datos)]),
  ) as unknown as Almacen;
}

/** Lo que no cambia en la demostración: noticias, farmacias de turno y sugerencias. */
export const dbReal: Almacen = redis() ?? (g.__almacenIguazu ??= memoria());
/** En la demostración, lo que hace la gente se guarda con otro nombre: al volver a la página normal se arranca de cero. */
export const db: Almacen = DEMO ? (g.__mezclaIguazu ??= juntar(demostracion(), conPrefijo(dbReal, "prueba:"))) : dbReal;
