import type { Metadata } from "next";
import { Cuenta } from "@/componentes/Sesion";

export const metadata: Metadata = { title: "Tu cuenta" };

export default function TuCuenta() {
  return (
    <div className="columna">
      <h1>Tu cuenta</h1>
      <Cuenta />
    </div>
  );
}
