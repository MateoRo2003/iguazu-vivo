import { z } from "zod";
import { contarReclamo, contarVisita } from "@/lib/acciones";
import { db } from "@/lib/almacen";
import { contador } from "@/lib/api";
import { ASUNTOS, LISTA_ASUNTOS } from "@/lib/reclamos";

const Cuerpo = z.discriminatedUnion("que", [
  z.object({ que: z.literal("visita"), instalada: z.boolean() }),
  z.object({ que: z.literal("reclamo"), asunto: z.enum(LISTA_ASUNTOS) }),
]);

export const POST = (req: Request) =>
  contador(req, Cuerpo, (d, red) => (d.que === "visita" ? contarVisita(db, red, d.instalada) : contarReclamo(db, red, ASUNTOS.get(d.asunto)!.entidad)));
