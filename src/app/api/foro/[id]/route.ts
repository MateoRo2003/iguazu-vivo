import { db } from "@/lib/almacen";
import { responder } from "@/lib/api";
import { usuarioActual } from "@/lib/auth";
import { leer } from "@/lib/foro";

/** Sin guardar en Vercel: quien escribió ve también lo suyo que está en revisión. */
export const GET = async (_: Request, { params }: RouteContext<"/api/foro/[id]">) => {
  const { id } = await params;
  return responder(async () => leer(db, id, await usuarioActual()));
};
