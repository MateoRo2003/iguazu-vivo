import { z } from "zod";
import { votar } from "@/lib/acciones";
import { db } from "@/lib/almacen";
import { accion } from "@/lib/api";

const Cuerpo = z.object({ ids: z.array(z.uuid()).min(1).max(100), voto: z.enum(["si", "no"]) });

export const POST = (req: Request) => accion(req, Cuerpo, async (d, p) => ({ votos: await votar(db, p, d.ids, d.voto) }));
