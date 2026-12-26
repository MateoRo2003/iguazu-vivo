import { z } from "zod";
import { db } from "@/lib/almacen";
import { accionConCuenta } from "@/lib/api";
import { cola, desbloquear, moderar } from "@/lib/foro";
import { escondidas, esconder, mostrarDeNuevo } from "@/lib/noticias";
import { buzon, sacarDelBuzon } from "@/lib/recibir";

const Cuerpo = z.discriminatedUnion("accion", [
  z.object({ accion: z.literal("ver") }),
  z.object({ accion: z.enum(["aprobar", "borrar", "bloquear"]), ref: z.string().max(120) }),
  z.object({ accion: z.literal("desbloquear"), id: z.string().max(40) }),
  z.object({ accion: z.literal("leida"), id: z.string().max(40) }),
  z.object({ accion: z.literal("esconder"), ids: z.array(z.string().max(40)).min(1).max(10) }),
  z.object({ accion: z.literal("mostrar"), id: z.string().max(40) }),
]);

export const POST = (req: Request) =>
  accionConCuenta(req, Cuerpo, async (d, u) => {
    if (d.accion === "desbloquear") await desbloquear(db, u, d.id);
    else if (d.accion === "leida") await sacarDelBuzon(db, u, d.id);
    else if (d.accion === "esconder") await esconder(db, u, d.ids);
    else if (d.accion === "mostrar") await mostrarDeNuevo(db, u, d.id);
    else if (d.accion !== "ver") await moderar(db, u, d.ref, d.accion);
    const [c, b, e] = await Promise.all([cola(db, u), buzon(db, u), escondidas(db, u)]);
    return { ...c, buzon: b, escondidas: e };
  });
