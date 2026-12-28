import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CabeceraForo } from "@/componentes/Foro";
import { BotonGoogle } from "@/componentes/Sesion";
import { usuarioActual } from "@/lib/auth";
import { HAY_GOOGLE } from "@/lib/config";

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
    <div className="columna entrar">
      <CabeceraForo volver={destino} titulo={<h1>Entrar</h1>} />
      <p>Hace falta solo para escribir en el foro. Para leerlo, avisar en el mapa o marcar la fila del puente, no.</p>
      {error && <p className="error" role="alert">No se pudo entrar. Probá de nuevo.</p>}
      {HAY_GOOGLE ? <BotonGoogle destino={destino} /> : <p className="caja">El ingreso con Google todavía no está configurado.</p>}
      <dl>
        <dt>Qué ven los demás</dt>
        <dd>Tu apodo o “Anónimo”, lo que elijas cada vez. Nunca tu nombre, tu foto ni tu correo.</dd>
        <dt>Para qué se usa Google</dt>
        <dd>Para que puedas borrar lo que escribiste y para frenar abusos. Tu correo no se guarda: queda un código hecho a partir de él.</dd>
      </dl>
      <p className="nota">Al entrar aceptás las <Link href="/terminos#foro">reglas del foro</Link> y la <Link href="/privacidad#foro">política de privacidad</Link>.</p>
    </div>
  );
}
