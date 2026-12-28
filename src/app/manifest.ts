import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Iguazú Vivo",
    short_name: "Iguazú Vivo",
    description: "Qué pasa ahora en Puerto Iguazú: avisos de los vecinos, farmacia de turno, noticias y foro.",
    lang: "es-AR",
    id: "/",
    start_url: "/",
    orientation: "portrait",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0a5c36",
    // El teléfono muestra los primeros tres o cuatro
    shortcuts: [
      { name: "Farmacia de turno", url: "/?ver=farmacia" },
      { name: "Avisar algo", url: "/?ver=reportar" },
      { name: "Puente a Foz", url: "/?ver=puente" },
      { name: "Noticias", url: "/noticias" },
      { name: "Foro", url: "/foro" },
    ],
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
