import { after } from "next/server";
import { db } from "@/lib/almacen";
import { responder } from "@/lib/api";
import { noticias } from "@/lib/noticias";

export const dynamic = "force-dynamic";

/** Igual para todos: Vercel lo guarda un par de minutos. */
export const GET = () =>
  responder(async () => {
    const { lista, falta } = await noticias(db);
    if (falta) after(() => falta().catch(console.error));
    return { lista, hora: Date.now() };
  }, { "Cache-Control": "public, max-age=0, s-maxage=120, stale-while-revalidate=300" });
