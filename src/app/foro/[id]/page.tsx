import type { Metadata, Viewport } from "next";
import { cache } from "react";
import { Hilo } from "@/componentes/ForoHilo";
import { db } from "@/lib/almacen";
import { leer } from "@/lib/foro";
import { claseDe, urlFoto } from "@/lib/temas";

/** Como lo ve cualquiera: lo que está en revisión o se borró no muestra nada en la vista previa. */
const cargar = cache((id: string) => leer(db, id).then((hilo) => ({ hilo, hora: Date.now() }), () => null));

/** En Android, que el teclado no tape el campo para responder. */
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

// Fuera de los buscadores: si algo se borra, no tiene que quedar copiado en otro lado.
// Los datos para la vista previa de WhatsApp sí van: así se ve la foto de la mascota al compartir.
export async function generateMetadata({ params }: PageProps<"/foro/[id]">): Promise<Metadata> {
  const { id } = await params;
  const robots = { index: false };
  const p = (await cargar(id))?.hilo.post;
  if (!p) return { title: "Foro", robots };
  const clase = claseDe(p.tema, p.clase);
  const title = clase ? `${p.resuelto ? clase.listo : clase.mensaje}: ${p.titulo}` : p.titulo;
  const description = [p.lugar?.nombre, p.texto.replace(/\s+/g, " ")].filter(Boolean).join(". ").slice(0, 160);
  const [foto] = p.fotos;
  return {
    title,
    description,
    robots,
    openGraph: {
      title, description, siteName: "Iguazú Vivo", locale: "es_AR", type: "article",
      ...(foto && { images: [{ url: urlFoto(id, 0), width: foto.ancho, height: foto.alto, alt: p.titulo }] }),
    },
  };
}

/** El texto va ya en la página: a quien abre el enlace de WhatsApp con poca señal le aparece enseguida. */
export default async function Pagina({ params }: PageProps<"/foro/[id]">) {
  const { id } = await params;
  const listo = await cargar(id);
  return <Hilo key={id} id={id} inicial={listo?.hilo ?? null} hora={listo?.hora} />;
}
