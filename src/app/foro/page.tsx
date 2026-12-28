import type { Metadata } from "next";
import { Suspense } from "react";
import { ListaCargando, ListaForo } from "@/componentes/ForoLista";

export const metadata: Metadata = { title: "Foro" };

export default function Pagina() {
  return <Suspense fallback={<ListaCargando />}><ListaForo /></Suspense>;
}
