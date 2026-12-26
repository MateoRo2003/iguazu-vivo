import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // El botón de desarrollo tapaba la barra de abajo
  devIndicators: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        // OpenStreetMap pide el Referer para servir el mapa
        // Mientras es una prueba, que no salga en Google
        ...(process.env.SITIO_ABIERTO === "si" && process.env.NEXT_PUBLIC_DEMO !== "si" ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
  ],
};

export default nextConfig;
