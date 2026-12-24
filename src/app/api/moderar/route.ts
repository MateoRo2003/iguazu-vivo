import { z } from "zod";
import { db } from "@/lib/almacen";
import { accionConCuenta } from "@/lib/api";
import { cola, desbloquear, moderar } from "@/lib/foro";

const Cuerpo = z.discriminatedUnion("accion", [
  z.object({ accion: z.literal("ver") }),
  z.object({ accion: z.enum(["aprobar", "borrar", "bloquear"]), ref: z.string().max(120) }),
  z.object({ accion: z.literal("desbloquear"), id: z.string().max(40) }),
]);

export const POST = (req: Request) =>
  accionConCuenta(req, Cuerpo, async (d, u) => {
    if (d.accion === "desbloquear") await desbloquear(db, u, d.id);
    else if (d.accion !== "ver") await moderar(db, u, d.ref, d.accion);
    return cola(db, u);
  });
