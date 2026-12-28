import type { Metadata } from "next";
import { Cabecera } from "@/componentes/Cabecera";
import { Moderar } from "@/componentes/Moderar";

export const metadata: Metadata = { title: "Administrar", robots: { index: false } };

export default function Pagina() {
  return (
    <div className="columna ancha administrar">
      <Cabecera titulo="Administrar" volver="/mas" />
      <Moderar />
    </div>
  );
}
