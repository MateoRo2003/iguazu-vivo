"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useAhora, useAncho, useEstado } from "@/lib/cliente";
import { avisos, donde } from "@/lib/reportes";
import { enEsquina, plural } from "@/lib/textos";
import { TIPOS } from "@/lib/tipos";
import { Renglon } from "./Menu";
import { haceCuanto, Minutos } from "./Minutos";
import { Hace, nombreDe } from "./Panel";
import { BloqueTurno } from "./Turno";

function Contenido() {
  const estado = useEstado();
  const ahora = useAhora();
  const lista = useMemo(() => avisos((estado?.reportes ?? []).filter((r) => r.vence > ahora)), [estado, ahora]);
  return (
    <>
      <BloqueTurno />
      <section className="grupo" style={{ gap: 12 }}>
        <div className="grupo-titulo"><h2>Puente a Foz</h2><span className="nota">{haceCuanto(estado, ahora)}</span></div>
        <Minutos estado={estado} ahora={ahora} />
        <Link className="enlace" href="/?ver=puente">Ver el puente</Link>
      </section>
      {lista.length > 0 && (
        <section className="grupo">
          <div className="grupo-titulo"><h2>{plural(lista.length, "aviso")} en el mapa</h2><Link className="enlace" href="/">Ver todos</Link></div>
          <ul className="renglones">
            {lista.slice(0, 3).map((a) => (
              <Renglon key={a.clave} icono={TIPOS[a.tipo].icono} clase={a.tipo} titulo={nombreDe(a.tipo)} detalle={enEsquina(donde(a))} valor={<Hace aviso={a} ahora={ahora} />} href={`/?${new URLSearchParams({ ver: "aviso", id: a.clave })}`} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Al costado de las otras páginas, si la pantalla es ancha: lo que se viene a mirar sin tener que volver al mapa. */
export function Ahora() {
  const ancho = useAncho();
  return <aside className="lado" aria-label="Ahora en Iguazú">{ancho && <Contenido />}</aside>;
}
