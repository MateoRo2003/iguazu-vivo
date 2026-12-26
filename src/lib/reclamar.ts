// Manda por correo el reclamo que escribió una persona. No se guarda: solo queda contado.

import type { Persona } from "./acciones";
import type { Almacen } from "./almacen";
import { SALIDAS, type Salidas } from "./avisar";
import { Aviso } from "./aviso";
import { barrioDe } from "./barrios";
import { enIguazu } from "./calles";
import { anotar, anotarUso } from "./metricas";
import { ASUNTOS, escribirReclamo, type Reclamo } from "./reclamos";
import { DIA, TIPOS, type TipoReporte } from "./tipos";

/** Por día. Con datos móviles mucha gente comparte la misma red. */
const TOPES = { persona: 3, red: 15, entidad: 40 };

export async function mandarReclamo(
  db: Almacen, p: Persona, r: Reclamo & { correo: string }, ahora = Date.now(), salidas: Salidas = SALIDAS,
): Promise<{ numero: string }> {
  const { entidad } = ASUNTOS.get(r.asunto)!;
  const para = salidas.correos(entidad, r.asunto);
  if (!salidas.activo || !para.length) throw new Aviso("Este reclamo no se puede mandar desde la página.", 503);
  if (r.punto && !enIguazu(r.punto)) throw new Aviso("Ese punto queda fuera de Puerto Iguazú.");

  const cuenta = (quien: string) => db.contar(`limite:reclamo:${quien}`, DIA / 1000);
  const [mios, red] = await Promise.all([cuenta(`d:${p.dispositivo}`), cuenta(`r:${p.red}`)]);
  if (mios > TOPES.persona || red > TOPES.red) throw new Aviso(`Se pueden mandar hasta ${TOPES.persona} reclamos por día. Probá mañana.`, 429);
  if ((await cuenta(`e:${entidad}`)) > TOPES.entidad) throw new Aviso("Hoy ya se mandaron muchos reclamos. Probá mañana.", 429);

  const numero = `IV-${await db.hincrby("contadores", "reclamos", 1)}`;
  try {
    await salidas.enviar({ para, responder: r.correo, ...escribirReclamo(r, numero) });
  } catch (e) {
    console.error("No salió el reclamo", e);
    throw new Aviso("No pudimos mandar el reclamo. Probá de nuevo en un rato.", 502);
  }
  await anotarUso(db, "reclamo", entidad, ahora);
  if (r.asunto in TIPOS) await anotar(db, "correos", { tipo: r.asunto as TipoReporte, barrio: r.punto ? (barrioDe(r.punto)?.id ?? null) : null }, ahora);
  return { numero };
}
