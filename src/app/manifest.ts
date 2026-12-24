import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Iguazú Vivo",
    short_name: "Iguazú Vivo",
    description: "Fila del puente a Foz y cortes en Puerto Iguazú, avisados por los vecinos.",
    lang: "es-AR",
    id: "/",
    start_url: "/",
    orientation: "portrait",
    display: "standalone",
    background_color: "#f8f4ed",
    theme_color: "#0a5c36",
    shortcuts: [
      { name: "Puente a Foz", url: "/?ver=puente" },
      { name: "Avisar algo", url: "/?ver=reportar" },
      { name: "Foro", url: "/foro" },
    ],
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
