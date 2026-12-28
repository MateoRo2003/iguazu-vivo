import type { Metadata } from "next";
import { Suspense } from "react";
import { Ahora } from "@/componentes/Ahora";
import { Cabecera } from "@/componentes/Cabecera";
import { Noticias, NoticiasCargando } from "@/componentes/Noticias";

export const metadata: Metadata = {
  title: "Noticias",
  description: "Los titulares de los medios de Puerto Iguazú en un solo lugar, con el link a cada nota.",
};

export default function Pagina() {
  return (
    <div className="con-lado">
      <div className="columna noticias">
        <Cabecera titulo="Noticias" />
        <Suspense fallback={<NoticiasCargando />}><Noticias /></Suspense>
      </div>
      <Ahora />
    </div>
  );
}
