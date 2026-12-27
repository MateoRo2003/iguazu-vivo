// Junta los datos de prueba con lo que hace la gente, como si fueran una sola base.

import type { Almacen } from "./almacen";

/** Cuentas: se suma lo de las dos. En lo demás, lo de la gente reemplaza al dato de prueba. */
const SUMAN = /^(metricas:|uso:|votos$|foro:(cantidad|denuncias|aprobados)$)/;
/** Marca de que la gente borró un dato de prueba. */
const BORRADO = { borrado: true };
const esBorrado = (x: unknown) => typeof x === "object" && x !== null && "borrado" in x;

/** Las mismas funciones, con otro nombre adelante de cada clave. */
export const conPrefijo = (a: Almacen, prefijo: string): Almacen =>
  Object.fromEntries(
    Object.entries(a).map(([nombre, hacer]) => [nombre, (clave: string, ...datos: unknown[]) => (hacer as (...d: unknown[]) => unknown)(prefijo + clave, ...datos)]),
  ) as unknown as Almacen;

/** `prueba` solo se lee. Todo lo que se escribe va a `gente`. */
export function juntar(prueba: Almacen, gente: Almacen): Almacen {
  const elegir = <T>(clave: string, p: T | null, g: T | null): T | null => {
    if (g === null) return p;
    if (esBorrado(g)) return null;
    return SUMAN.test(clave) && p !== null ? ((Number(p) + Number(g)) as T) : g;
  };

  const junto: Almacen = {
    ...gente,
    async hgetall<T>(c: string) {
      const [p, g] = await Promise.all([prueba.hgetall<T>(c), gente.hgetall<T>(c)]);
      for (const k of Object.keys(g)) {
        const x = elegir(c, p[k] ?? null, g[k]);
        if (x === null) delete p[k];
        else p[k] = x;
      }
      return p;
    },
    async hget<T>(c: string, k: string) {
      const [p, g] = await Promise.all([prueba.hget<T>(c, k), gente.hget<T>(c, k)]);
      return elegir(c, p, g);
    },
    async hmget<T>(c: string, ks: string[]) {
      const [p, g] = await Promise.all([prueba.hmget<T>(c, ks), gente.hmget<T>(c, ks)]);
      return ks.map((_, i) => elegir(c, p[i], g[i]));
    },
    async hsetnx(c, k, v) {
      const g = await gente.hget(c, k);
      if (esBorrado(g)) return gente.hset(c, k, v).then(() => true);
      if (g === null && (await prueba.hget(c, k)) !== null) return false;
      return gente.hsetnx(c, k, v);
    },
    async hdel(c, ...ks) {
      const p = SUMAN.test(c) ? [] : await prueba.hmget(c, ks);
      const n = await Promise.all(
        ks.map(async (k, i) => {
          if ((p[i] ?? null) === null) return gente.hdel(c, k);
          if (esBorrado(await gente.hget(c, k))) return 0;
          await gente.hset(c, k, BORRADO);
          return 1;
        }),
      );
      return n.reduce((s, x) => s + x, 0);
    },
    async hincrby(c, k, n) {
      const [p, g] = await Promise.all([prueba.hget<number>(c, k), gente.hincrby(c, k, n)]);
      return Number(p ?? 0) + g;
    },
    async lrange<T>(c: string, desde: number, hasta: number) {
      const [p, g] = await Promise.all([prueba.lrange<T>(c, 0, hasta), gente.lrange<T>(c, 0, hasta)]);
      const todos = [...g, ...p];
      if (!g.length || !p.length) return todos.slice(desde, hasta + 1);
      // Las dos vienen de lo más nuevo a lo más viejo: se ordenan juntas por fecha
      const cuando = await fechas(c, todos);
      return todos.map((x, i) => ({ x, t: cuando[i] })).sort((a, b) => b.t - a.t).slice(desde, hasta + 1).map(({ x }) => x);
    },
    tomar: async (c) => (await gente.tomar(c)) ?? prueba.tomar(c),
  };

  async function fechas(clave: string, valores: unknown[]): Promise<number[]> {
    if (/^foro:(ids|mapa|tema)/.test(clave)) return (await junto.hmget<{ creado: number }>("foro:posts", valores as string[])).map((x) => x?.creado ?? 0);
    return valores.map((x) => {
      const { cruzo, cuando } = x as { cruzo?: number; cuando?: number };
      return cruzo ?? cuando ?? 0;
    });
  }

  return junto;
}
