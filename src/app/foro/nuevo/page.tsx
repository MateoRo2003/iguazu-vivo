import type { Metadata } from "next";
import { Suspense } from "react";
import { Nuevo } from "@/componentes/Foro";

export const metadata: Metadata = { title: "Escribir en el foro", robots: { index: false } };

export default function Pagina() {
  return <Suspense><Nuevo /></Suspense>;
}
