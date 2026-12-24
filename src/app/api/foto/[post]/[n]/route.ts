import { z } from "zod";
import { db } from "@/lib/almacen";
import { usuarioActual } from "@/lib/auth";
import { Aviso } from "@/lib/aviso";
import { verFoto } from "@/lib/foro";
import { MAX_FOTOS } from "@/lib/temas";

const Ruta = z.object({ post: z.uuid(), n: z.union([z.literal("mini"), z.coerce.number().int().min(0).max(MAX_FOTOS - 1)]) });

export const GET = async (_: Request, { params }: RouteContext<"/api/foto/[post]/[n]">) => {
  const r = Ruta.safeParse(await params);
  try {
    if (!r.success) throw new Aviso("Esa foto no está.", 404);
    const { datos, publica } = await verFoto(db, r.data.post, r.data.n, await usuarioActual());
    return new Response(Buffer.from(datos, "base64"), {
      headers: {
        "Content-Type": "image/webp",
        // Pocos minutos en Vercel: si se borra o se oculta, deja de verse enseguida
        "Cache-Control": publica ? "public, max-age=300, s-maxage=300" : "private, no-store",
      },
    });
  } catch (e) {
    if (!(e instanceof Aviso)) console.error(e);
    return new Response(null, { status: e instanceof Aviso ? e.status : 500, headers: { "Cache-Control": "no-store" } });
  }
};
