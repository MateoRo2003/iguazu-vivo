import { db } from "@/lib/almacen";
import { responder } from "@/lib/api";
import { usuarioActual } from "@/lib/auth";
import { yo } from "@/lib/foro";

export const GET = () => responder(async () => yo(db, await usuarioActual()));
