// Ayudas para las rutas de la API.

import { cookies, headers } from "next/headers";
import { after } from "next/server";
import type { z } from "zod";
import { estado, type Persona } from "./acciones";
import { db } from "./almacen";
import { usuarioActual } from "./auth";
import { avisarEntidades } from "./avisar";
import { Aviso } from "./aviso";
import { huella } from "./config";
import type { Usuario } from "./foro";

const COOKIE = "dispositivo";
const ID = /^[0-9a-f-]{36}$/;

const redActual = async () => huella("ip", (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local");

/** Quién hace la acción: una cookie al azar y una huella de la IP. No hay cuentas en esta etapa. */
async function persona(): Promise<Persona> {
  const [c, red] = await Promise.all([cookies(), redActual()]);
  let dispositivo = c.get(COOKIE)?.value ?? "";
  if (!ID.test(dispositivo)) {
    dispositivo = crypto.randomUUID();
    c.set(COOKIE, dispositivo, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 365 * 24 * 3600,
      path: "/",
    });
  }
  return { dispositivo, red };
}

/** Corre algo y convierte los errores en respuestas. */
export async function responder(hacer: () => Promise<object>, headers: HeadersInit = { "Cache-Control": "no-store" }): Promise<Response> {
  try {
    return Response.json(await hacer(), { headers });
  } catch (e) {
    if (e instanceof Aviso) return Response.json({ error: e.message }, { status: e.status, headers: { "Cache-Control": "no-store" } });
    console.error(e);
    return Response.json({ error: "Algo falló. Probá de nuevo." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

async function cuerpo<T extends z.ZodType>(req: Request, esquema: T): Promise<z.infer<T>> {
  const r = esquema.safeParse(await req.json().catch(() => null));
  if (!r.success) throw new Aviso("Datos inválidos");
  return r.data;
}

/** Acción sin cuenta (mapa y puente). Responde con el estado ya actualizado. */
export const accion = <T extends z.ZodType>(req: Request, esquema: T, hacer: (datos: z.infer<T>, p: Persona) => Promise<object>) =>
  responder(async () => {
    const datos = await cuerpo(req, esquema);
    const hecho = await hacer(datos, await persona());
    const e = await estado(db);
    // Después de responder: que nadie espere a que salga un correo
    after(() => avisarEntidades(db, e.reportes).catch(console.error));
    return { ...hecho, estado: e };
  });

/** Acción sin cuenta que no toca el mapa ni el puente. */
export const accionSuelta = <T extends z.ZodType>(req: Request, esquema: T, hacer: (datos: z.infer<T>, p: Persona) => Promise<void>) =>
  responder(async () => {
    await hacer(await cuerpo(req, esquema), await persona());
    return {};
  });

/** Solo suma a un contador: no pone la cookie ni mira cuál es. */
export const contador = <T extends z.ZodType>(req: Request, esquema: T, hacer: (datos: z.infer<T>, red: string) => Promise<void>) =>
  responder(async () => {
    await hacer(await cuerpo(req, esquema), await redActual());
    return {};
  });

/** Acción del foro: hace falta haber entrado. */
export const accionConCuenta = <T extends z.ZodType>(req: Request, esquema: T, hacer: (datos: z.infer<T>, u: Usuario) => Promise<object | void>) =>
  responder(async () => {
    const u = await usuarioActual();
    if (!u) throw new Aviso("Tenés que entrar con tu cuenta.", 401);
    return (await hacer(await cuerpo(req, esquema), u)) ?? {};
  });
