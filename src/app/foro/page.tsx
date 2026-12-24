import type { Metadata } from "next";
import { Suspense } from "react";
import { ListaForo } from "@/componentes/Foro";

export const metadata: Metadata = { title: "Foro" };

export default function Pagina() {
  return <Suspense><ListaForo /></Suspense>;
}
