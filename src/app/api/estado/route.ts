import { estado } from "@/lib/acciones";
import { db } from "@/lib/almacen";

export const dynamic = "force-dynamic";

/** Igual para todos, así Vercel lo guarda 30 segundos y no se consulta la base por cada visitante. */
export async function GET() {
  return Response.json(await estado(db), {
    headers: { "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=30" },
  });
}
