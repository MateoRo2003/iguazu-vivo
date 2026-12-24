import type { Metadata } from "next";
import { cache } from "react";
import { Hilo } from "@/componentes/Foro";
import { db } from "@/lib/almacen";
import { leer } from "@/lib/foro";
import { claseDe, urlFoto } from "@/lib/temas";

/** Como lo ve cualquiera: lo que está en revisión o se borró no muestra nada en la vista previa. */
const publicacion = cache((id: string) => leer(db, id).then((h) => h.post, () => null));

// Fuera de los buscadores: si algo se borra, no tiene que quedar copiado en otro lado.
// Los datos para la vista previa de WhatsApp sí van: así se ve la foto de la mascota al compartir.
export async function generateMetadata({ params }: PageProps<"/foro/[id]">): Promise<Metadata> {
  const { id } = await params;
  const robots = { index: false };
  const p = await publicacion(id);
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

export default async function Pagina({ params }: PageProps<"/foro/[id]">) {
  return <Hilo id={(await params).id} />;
}
