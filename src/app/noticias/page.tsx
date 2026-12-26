import type { Metadata } from "next";
import { Noticias } from "@/componentes/Noticias";

export const metadata: Metadata = {
  title: "Noticias",
  description: "Los titulares de los medios de Puerto Iguazú en un solo lugar, con el link a cada nota.",
};

export default function Pagina() {
  return <Noticias />;
}
