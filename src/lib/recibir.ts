// Guarda y muestra el buzón de sugerencias. Solo lo lee quien administra.

import type { Persona } from "./acciones";
import type { Almacen } from "./almacen";
import { Aviso } from "./aviso";
import type { EnBuzon, Sugerencia } from "./buzon";
import { exigirAdmin, type Usuario } from "./foro";
import { DIA } from "./tipos";

const CLAVE = "buzon";
export const GUARDA_BUZON = 180 * DIA;
export const MAX_BUZON = 500;
const POR_DIA = { dispositivo: 5, red: 25 };

/** Lo que no venció, de lo más viejo a lo más nuevo. Lo vencido se borra al pasar. */
async function vigentes(db: Almacen, ahora: number): Promise<EnBuzon[]> {
  const todas = Object.values(await db.hgetall<EnBuzon>(CLAVE));
  const viejas = todas.filter((s) => ahora - s.creado >= GUARDA_BUZON).map((s) => s.id);
  if (viejas.length) await db.hdel(CLAVE, ...viejas);
  return todas.filter((s) => !viejas.includes(s.id)).sort((a, b) => a.creado - b.creado);
}

export async function sugerir(db: Almacen, p: Persona, s: Sugerencia, ahora = Date.now()) {
  const [a, b] = await Promise.all([db.contar(`limite:buzon:d:${p.dispositivo}`, 86_400), db.contar(`limite:buzon:r:${p.red}`, 86_400)]);
  if (a > POR_DIA.dispositivo || b > POR_DIA.red) throw new Aviso("Ya mandaste varias hoy. Probá de nuevo mañana.", 429);
  if ((await vigentes(db, ahora)).length >= MAX_BUZON) throw new Aviso("El buzón está lleno. Probá de nuevo en unos días.", 503);
  const id = crypto.randomUUID();
  await db.hset(CLAVE, id, { ...s, id, creado: ahora } satisfies EnBuzon);
}

export async function buzon(db: Almacen, u: Usuario, ahora = Date.now()) {
  exigirAdmin(u);
  return vigentes(db, ahora);
}

export async function sacarDelBuzon(db: Almacen, u: Usuario, id: string) {
  exigirAdmin(u);
  await db.hdel(CLAVE, id);
}
