import { z } from "zod";
import { db, dbReal } from "@/lib/almacen";
import { accionConCuenta } from "@/lib/api";
import { cargarTurnos, turnosCargados } from "@/lib/cargar-turnos";
import { cola, desbloquear, moderar } from "@/lib/foro";
import { escondidas, esconder, mostrarDeNuevo } from "@/lib/noticias";
import { buzon, sacarDelBuzon } from "@/lib/recibir";
import { LISTA_FARMACIAS } from "@/lib/turnos";

const Cuerpo = z.discriminatedUnion("accion", [
  z.object({ accion: z.literal("ver") }),
  z.object({ accion: z.enum(["aprobar", "borrar", "bloquear"]), ref: z.string().max(120) }),
  z.object({ accion: z.literal("desbloquear"), id: z.string().max(40) }),
  z.object({ accion: z.literal("leida"), id: z.string().max(40) }),
  z.object({ accion: z.literal("esconder"), ids: z.array(z.string().max(40)).min(1).max(10) }),
  z.object({ accion: z.literal("mostrar"), id: z.string().max(40) }),
  z.object({ accion: z.literal("turnos"), mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), dias: z.array(z.enum(LISTA_FARMACIAS).nullable()).max(31) }),
]);

export const POST = (req: Request) =>
  accionConCuenta(req, Cuerpo, async (d, u) => {
    if (d.accion === "desbloquear") await desbloquear(db, u, d.id);
    else if (d.accion === "leida") await sacarDelBuzon(dbReal, u, d.id);
    else if (d.accion === "esconder") await esconder(dbReal, u, d.ids);
    else if (d.accion === "mostrar") await mostrarDeNuevo(dbReal, u, d.id);
    else if (d.accion === "turnos") await cargarTurnos(dbReal, u, d.mes, d.dias);
    else if (d.accion !== "ver") await moderar(db, u, d.ref, d.accion);
    const [c, b, e, turnos] = await Promise.all([cola(db, u), buzon(dbReal, u), escondidas(dbReal, u), turnosCargados(dbReal)]);
    return { ...c, buzon: b, escondidas: e, turnos };
  });
