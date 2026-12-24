// Lo que cambia entre local y producción sale de variables de entorno.

import { createHmac } from "node:crypto";

export const ES_DESARROLLO = process.env.NODE_ENV === "development";
export const HAY_GOOGLE = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Correos que pueden moderar el foro. */
export const ADMINS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

/** Identificador que no se puede volver atrás. Así no se guardan correos ni direcciones IP. */
export function huella(tipo: "ip" | "usuario", valor: string): string {
  const secreto = process.env.NEXTAUTH_SECRET || (process.env.NODE_ENV === "production" ? null : "desarrollo");
  if (!secreto) throw new Error("Falta NEXTAUTH_SECRET");
  return createHmac("sha256", secreto).update(`${tipo}:${valor}`).digest("hex").slice(0, 24);
}
