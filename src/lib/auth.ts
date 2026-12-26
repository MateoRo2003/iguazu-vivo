import { getServerSession, type NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { ADMINS, ES_DESARROLLO, HAY_GOOGLE, huella } from "./config";
import { DEMO } from "./modo";
import type { Usuario } from "./foro";

export const authOptions: NextAuthOptions = {
  providers: HAY_GOOGLE
    ? [GoogleProvider({ clientId: process.env.GOOGLE_CLIENT_ID!.trim(), clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim() })]
    : [],
  session: { strategy: "jwt" },
  pages: { signIn: "/entrar" },
};

/** En desarrollo sin credenciales de Google, entrás como un usuario local para poder probar. */
export const LOGIN_LOCAL = ES_DESARROLLO && !HAY_GOOGLE && !DEMO;

export async function usuarioActual(): Promise<Usuario | null> {
  if (LOGIN_LOCAL) return { id: huella("usuario", "local@desarrollo"), admin: true };
  if (!HAY_GOOGLE) return null;
  let s;
  try {
    s = await getServerSession(authOptions);
  } catch (e) {
    console.error("No se pudo leer la sesión (¿falta NEXTAUTH_SECRET?):", e);
    return null;
  }
  const email = s?.user?.email?.toLowerCase();
  return email ? { id: huella("usuario", email), admin: ADMINS.includes(email) } : null;
}
