import { z } from "zod";
import { cruzar, entrarFila, marcarCola, salirFila } from "@/lib/acciones";
import { db } from "@/lib/almacen";
import { accion } from "@/lib/api";

const Cuerpo = z.discriminatedUnion("accion", [
  z.object({ accion: z.literal("entrar"), sentido: z.enum(["ida", "vuelta"]) }),
  z.object({ accion: z.literal("cola"), metros: z.number().int().min(0).max(10_000) }),
  z.object({ accion: z.literal("cruzar") }),
  z.object({ accion: z.literal("salir") }),
]);

export const POST = (req: Request) =>
  accion(req, Cuerpo, async (d, p) => {
    if (d.accion === "entrar") return { fila: await entrarFila(db, p, d.sentido) };
    if (d.accion === "cola") return { fila: await marcarCola(db, p, d.metros) };
    if (d.accion === "cruzar") return cruzar(db, p);
    await salirFila(db, p);
    return {};
  });
