import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BotonGoogle } from "@/componentes/Sesion";
import { usuarioActual } from "@/lib/auth";
import { HAY_GOOGLE } from "@/lib/config";
import { DEMO } from "@/lib/modo";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

/** Solo rutas de esta página: nunca mandar a otro sitio. */
function destinoSeguro(url: unknown): string {
  if (typeof url !== "string") return "/foro";
  try {
    const u = new URL(url, "http://aca");
    return url.startsWith("/") && u.host === "aca" ? u.pathname + u.search : "/foro";
  } catch {
    return "/foro";
  }
}

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  const { callbackUrl, error } = await searchParams;
  const destino = destinoSeguro(callbackUrl);
  if (await usuarioActual()) redirect(destino);
  return (
    <div className="columna">
      <h1>Entrar al foro</h1>
      <p>Usamos tu cuenta de Google solo para frenar abusos. Los demás no ven tu nombre ni tu correo, aunque elijas un apodo.</p>
      <p className="nota">Al entrar aceptás las <Link href="/terminos">reglas</Link> y la <Link href="/privacidad">política de privacidad</Link>.</p>
      {error && <p className="error" role="alert">No se pudo entrar. Probá de nuevo.</p>}
      {HAY_GOOGLE ? <BotonGoogle destino={destino} /> : <p className="caja">{DEMO ? "Es una demostración: acá el foro es solo para leer." : "El ingreso con Google todavía no está configurado."}</p>}
    </div>
  );
}
