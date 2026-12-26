import { after } from "next/server";
import { db } from "@/lib/almacen";
import { responder } from "@/lib/api";
import { ES_DESARROLLO } from "@/lib/config";
import { DEMO } from "@/lib/modo";
import { noticias, noticiasDeLaReal } from "@/lib/noticias";

export const dynamic = "force-dynamic";

/** Igual para todos: Vercel lo guarda un par de minutos. */
export const GET = () =>
  responder(async () => {
    const { lista, videos, falta } = await (DEMO && !ES_DESARROLLO ? noticiasDeLaReal() : noticias(db));
    if (falta) after(() => falta().catch(console.error));
    return { lista, videos, hora: Date.now() };
  }, { "Cache-Control": "public, max-age=0, s-maxage=120, stale-while-revalidate=300" });
