import { after } from "next/server";
import { dbNoticias } from "@/lib/almacen";
import { responder } from "@/lib/api";
import { noticias } from "@/lib/noticias";

export const dynamic = "force-dynamic";

/** Igual para todos: Vercel lo guarda un par de minutos. */
export const GET = () =>
  responder(async () => {
    const { lista, videos, falta } = await noticias(dbNoticias);
    if (falta) after(() => falta().catch(console.error));
    return { lista, videos, hora: Date.now() };
  }, { "Cache-Control": "public, max-age=0, s-maxage=120, stale-while-revalidate=300" });
