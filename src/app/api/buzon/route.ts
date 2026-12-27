import { z } from "zod";
import { dbReal } from "@/lib/almacen";
import { accionSuelta } from "@/lib/api";
import { LARGO_BUZON as L, LISTA_TEMAS_BUZON } from "@/lib/buzon";
import { sugerir } from "@/lib/recibir";

const Cuerpo = z.object({
  tema: z.enum(LISTA_TEMAS_BUZON),
  texto: z.string().trim().min(L.textoMin).max(L.texto),
  donde: z.string().trim().min(1).max(L.donde).optional(),
  contacto: z.string().trim().min(1).max(L.contacto).optional(),
  mapa: z.union([
    z.strictObject({ barrio: z.string().max(60) }),
    z.strictObject({ sitio: z.string().max(20) }),
    z.strictObject({ en: z.string().regex(/^-?\d{1,2}\.\d{1,6},-?\d{1,3}\.\d{1,6}$/) }),
  ]).optional(),
});

export const POST = (req: Request) => accionSuelta(req, Cuerpo, async (d, p) => void (await sugerir(dbReal, p, d)));
