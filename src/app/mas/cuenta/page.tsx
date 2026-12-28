import type { Metadata } from "next";
import { Ahora } from "@/componentes/Ahora";
import { Cabecera } from "@/componentes/Cabecera";
import { Cuenta } from "@/componentes/Cuenta";

export const metadata: Metadata = { title: "Tu cuenta" };

export default function TuCuenta() {
  return (
    <div className="con-lado">
      <div className="columna">
        <Cabecera titulo="Tu cuenta" volver="/mas" />
        <Cuenta />
      </div>
      <Ahora />
    </div>
  );
}
