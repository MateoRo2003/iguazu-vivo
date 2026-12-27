// Los turnos de farmacias que se cargan cada mes desde el panel.

import type { Almacen } from "./almacen";
import { Aviso } from "./aviso";
import { exigirAdmin, type Usuario } from "./foro";
import { DIA } from "./tipos";
import { DE_BASE, diasDe, mesDe, mesSiguiente, type Mes, type Meses } from "./turnos";

const CLAVE = "turnos";

export const turnosCargados = async (db: Almacen): Promise<Meses> => ({ ...DE_BASE, ...(await db.hgetall<Mes>(CLAVE)) });

export async function cargarTurnos(db: Almacen, u: Usuario, mes: string, dias: Mes, ahora = Date.now()) {
  exigirAdmin(u);
  const actual = mesDe(ahora);
  if (mes !== actual && mes !== mesSiguiente(actual)) throw new Aviso("Solo se puede cargar este mes o el que viene.");
  if (dias.length !== diasDe(mes)) throw new Aviso("Faltan o sobran días.");
  await db.hset(CLAVE, mes, dias);
  // El mes pasado puede hacer falta hasta las 8 del día 1
  const viejos = Object.keys(await db.hgetall<Mes>(CLAVE)).filter((m) => m < mesDe(ahora - 2 * DIA));
  if (viejos.length) await db.hdel(CLAVE, ...viejos);
}
