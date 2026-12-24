import { z } from "zod";
import { reportar } from "@/lib/acciones";
import { db } from "@/lib/almacen";
import { accion } from "@/lib/api";
import { LISTA_TIPOS } from "@/lib/tipos";

const Cuerpo = z.object({
  tipo: z.enum(LISTA_TIPOS),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const POST = (req: Request) => accion(req, Cuerpo, (d, p) => reportar(db, p, d.tipo, d));
