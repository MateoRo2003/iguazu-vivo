import { db, dbReal } from "@/lib/almacen";
import { responder } from "@/lib/api";
import { usuarioActual } from "@/lib/auth";
import { yo } from "@/lib/foro";
import { buzon } from "@/lib/recibir";
import type { Yo } from "@/lib/temas";

export const GET = () =>
  responder(async (): Promise<Yo> => {
    const u = await usuarioActual();
    const [y, b] = await Promise.all([yo(db, u), u?.admin ? buzon(dbReal, u) : null]);
    return b ? { ...y, buzon: b.length } : y;
  });
