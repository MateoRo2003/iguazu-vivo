import type { Metadata } from "next";
import { Suspense } from "react";
import { Nuevo, NuevoCargando } from "@/componentes/ForoNuevo";

export const metadata: Metadata = { title: "Escribir en el foro", robots: { index: false } };

export default function Pagina() {
  return <Suspense fallback={<NuevoCargando />}><Nuevo /></Suspense>;
}
