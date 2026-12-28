import type { Metadata } from "next";
import { Ahora } from "@/componentes/Ahora";
import { Cabecera } from "@/componentes/Cabecera";
import { Grupo, Renglon } from "@/componentes/Menu";

export const metadata: Metadata = { title: "Ayuda y reglas" };

export default function Ayuda() {
  return (
    <div className="con-lado">
      <div className="columna">
        <Cabecera titulo="Ayuda y reglas" volver="/mas" />
        <Grupo>
          <Renglon titulo="Cómo se usa" detalle="El mapa, los avisos, el puente y el foro" href="/mas/como-se-usa" />
          <Renglon titulo="Qué se puede avisar" detalle="Los 12 problemas y cuánto queda cada uno" href="/mas/avisos" />
        </Grupo>
        <Grupo>
          <Renglon titulo="Reglas y términos" detalle="De dónde salen los datos y qué no se puede publicar" href="/terminos" />
          <Renglon titulo="Privacidad" detalle="Qué se guarda y por cuánto tiempo" href="/privacidad" />
        </Grupo>
        <Grupo>
          <Renglon titulo="Sugerencias" detalle="Un barrio mal marcado, una calle que falta, una idea" href="/sugerencias" />
          <Renglon titulo="Contacto y bajas" detalle="Para que se saque algo del mapa o del foro" href="/contacto" />
        </Grupo>
      </div>
      <Ahora />
    </div>
  );
}
