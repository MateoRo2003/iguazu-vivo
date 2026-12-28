import type { Metadata } from "next";
import Link from "next/link";
import { Ahora } from "@/componentes/Ahora";
import { Cabecera } from "@/componentes/Cabecera";
import { Grupo, Renglon } from "@/componentes/Menu";
import { duracion } from "@/lib/textos";
import { GRUPOS, LISTA_TIPOS, TIPOS, type Grupo as IdGrupo } from "@/lib/tipos";

export const metadata: Metadata = { title: "Qué se puede avisar", description: "Los problemas que se pueden avisar en el mapa de Puerto Iguazú y en cuánto se borra cada aviso." };

export default function QueSePuedeAvisar() {
  return (
    <div className="con-lado">
      <div className="columna">
        <Cabecera titulo="Qué se puede avisar" volver="/mas/ayuda" />
        <p>Tocá uno para avisarlo. A la derecha, en cuánto se borra solo: si otro vecino confirma que sigue, dura más.</p>
        {(Object.keys(GRUPOS) as IdGrupo[]).map((g) => (
          <Grupo key={g} titulo={GRUPOS[g]}>
            {LISTA_TIPOS.filter((t) => TIPOS[t].grupo === g).map((t) => {
              const { icono, nombre, ayuda, tope, dura } = TIPOS[t];
              return <Renglon key={t} icono={icono} clase={t} titulo={nombre} detalle={<>{ayuda}{tope && `. Nunca queda más de ${duracion(tope)}`}</>} valor={duracion(dura)} href={`/?${new URLSearchParams({ ver: "marcar", tipo: t })}`} />;
            })}
          </Grupo>
        ))}
        <Link className="btn btn-principal" href="/?ver=reportar">Avisar algo</Link>
      </div>
      <Ahora />
    </div>
  );
}
