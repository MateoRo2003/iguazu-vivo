import { after } from "next/server";
import { dbReal } from "@/lib/almacen";
import { responder } from "@/lib/api";
import { noticias } from "@/lib/noticias";

export const dynamic = "force-dynamic";

/** Cuánto se espera a que lleguen las fotos y lo nuevo antes de responder. Lo que no llegó sigue después. */
const ESPERA = 4000;

/** Igual para todos: Vercel lo guarda un par de minutos. */
export const GET = () =>
  responder(async () => {
    let r = await noticias(dbReal);
    if (r.falta) {
      const trayendo = r.falta().catch(console.error);
      after(() => trayendo);
      await Promise.race([trayendo, new Promise((listo) => setTimeout(listo, ESPERA))]);
      r = await noticias(dbReal);
    }
    const { lista, videos } = r;
    return { lista, videos, hora: Date.now() };
  }, { "Cache-Control": "public, max-age=0, s-maxage=120, stale-while-revalidate=300" });
