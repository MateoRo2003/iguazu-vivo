import { dbReal } from "@/lib/almacen";
import { responder } from "@/lib/api";
import { turnosCargados } from "@/lib/cargar-turnos";

export const dynamic = "force-dynamic";

/** Igual para todos. Va el cronograma y no la farmacia de hoy: así el teléfono cambia solo a las 8 y sirve sin conexión. */
export const GET = () =>
  responder(async () => ({ meses: await turnosCargados(dbReal) }), { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=600" });
