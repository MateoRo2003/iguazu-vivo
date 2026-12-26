// Lo que cambia entre local y producción sale de variables de entorno.

import { createHmac, randomUUID } from "node:crypto";
import { DEMO } from "./modo";

export const ES_DESARROLLO = process.env.NODE_ENV === "development";
/** En la demostración nadie entra: el foro es para leer. */
export const HAY_GOOGLE = !DEMO && Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Correos que pueden moderar el foro. */
export const ADMINS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const DE_ESTE_PROCESO = randomUUID();

/** Identificador que no se puede volver atrás. Así no se guardan correos ni direcciones IP. */
export function huella(tipo: "ip" | "usuario", valor: string): string {
  const secreto = DEMO ? DE_ESTE_PROCESO : process.env.NEXTAUTH_SECRET || (process.env.NODE_ENV === "production" ? null : "desarrollo");
  if (!secreto) throw new Error("Falta NEXTAUTH_SECRET");
  return createHmac("sha256", secreto).update(`${tipo}:${valor}`).digest("hex").slice(0, 24);
}
