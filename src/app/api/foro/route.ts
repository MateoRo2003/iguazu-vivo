import { z } from "zod";
import { db } from "@/lib/almacen";
import { accionConCuenta, responder } from "@/lib/api";
import { borrar, comentar, denunciar, elegirApodo, listar, listarMapa, publicar, resolver } from "@/lib/foro";
import { claseDe, LARGO, LISTA_TEMAS, MAX_FOTOS } from "@/lib/temas";

const Filtro = z.object({ tema: z.enum(LISTA_TEMAS).nullable().catch(null), desde: z.coerce.number().int().min(0).max(5000).catch(0) });

/** Igual para todos: Vercel lo guarda unos segundos. */
export const GET = (req: Request) =>
  responder(() => {
    const q = new URL(req.url).searchParams;
    if (q.has("mapa")) return listarMapa(db);
    const clase = q.get("clase");
    const { tema, desde } = Filtro.parse({ tema: q.get("tema"), desde: q.get("desde") ?? 0 });
    return listar(db, tema, desde, tema && claseDe(tema, clase) ? clase : null);
  }, { "Cache-Control": "public, max-age=0, s-maxage=20, stale-while-revalidate=30" });

const texto = (max: number, min = 1) => z.string().trim().min(min).max(max);
const ref = z.string().regex(/^(p:[0-9a-f-]{36}|c:[0-9a-f-]{36}:[0-9a-f-]{36})$/);

const donde = z.union([
  z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  z.object({ barrio: z.string().max(60) }),
]);
/** En base64. Vercel no acepta más de 4,5 MB por pedido: las tres tienen que entrar. */
const foto = z.string().min(100).max(1_400_000);

const Cuerpo = z.discriminatedUnion("accion", [
  z.object({
    accion: z.literal("publicar"), tema: z.enum(LISTA_TEMAS), titulo: texto(LARGO.titulo, 5), texto: texto(LARGO.texto), anonimo: z.boolean(),
    clase: z.string().max(20).optional(), en: donde.optional(), fotos: z.array(foto).max(MAX_FOTOS).optional(), telefono: z.string().trim().max(30).optional(),
  }),
  z.object({ accion: z.literal("resolver"), post: z.uuid(), resuelto: z.boolean() }),
  z.object({ accion: z.literal("comentar"), post: z.uuid(), texto: texto(LARGO.comentario), anonimo: z.boolean() }),
  z.object({ accion: z.literal("denunciar"), ref }),
  z.object({ accion: z.literal("borrar"), ref }),
  z.object({ accion: z.literal("apodo"), apodo: texto(LARGO.apodoMax, LARGO.apodoMin).regex(/^[\p{L}\p{N}_. -]+$/u) }),
]);

export const POST = (req: Request) =>
  accionConCuenta(req, Cuerpo, async (d, u) => {
    switch (d.accion) {
      case "publicar":
        return publicar(db, u, d);
      case "resolver":
        return resolver(db, u, d.post, d.resuelto);
      case "comentar":
        return comentar(db, u, d);
      case "denunciar":
        return denunciar(db, u, d.ref);
      case "borrar":
        return borrar(db, u, d.ref);
      case "apodo":
        return elegirApodo(db, u, d.apodo);
    }
  });
