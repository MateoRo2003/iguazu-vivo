import { z } from "zod";
import { db } from "@/lib/almacen";
import { accion } from "@/lib/api";
import { mandarReclamo } from "@/lib/reclamar";
import { LARGO_RECLAMO as L, LISTA_ASUNTOS } from "@/lib/reclamos";
import { normalizar } from "@/lib/telefono";

/** En un renglón, sin espacios de más: varios de estos van en el asunto del correo. */
const renglon = (max: number, min = 0) => z.string().max(max).transform((t) => t.replace(/\s+/g, " ").trim()).pipe(z.string().min(min));

const Cuerpo = z.object({
  asunto: z.enum(LISTA_ASUNTOS),
  donde: renglon(L.donde, 3),
  detalle: z.string().trim().min(10).max(L.detalle),
  nombre: renglon(L.nombre, 3),
  correo: z.email().max(L.correo),
  telefono: z.string().max(L.telefono).transform(normalizar).pipe(z.string()).optional(),
  cliente: renglon(L.cliente).optional(),
  punto: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
});

export const POST = (req: Request) => accion(req, Cuerpo, (d, p) => mandarReclamo(db, p, d));
