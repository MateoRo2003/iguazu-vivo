import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/componentes/Icono";
import { duracion } from "@/lib/textos";
import { GRUPOS, LISTA_TIPOS, TIPOS, type Grupo } from "@/lib/tipos";

export const metadata: Metadata = { title: "Qué se puede avisar" };

export default function QueSePuedeAvisar() {
  return (
    <div className="columna">
      <h1>Qué se puede avisar</h1>
      <p className="nota">A la derecha, en cuánto se borra solo. Si otro vecino confirma que sigue, dura más.</p>
      {(Object.keys(GRUPOS) as Grupo[]).map((g) => (
        <section className="grupo" key={g}>
          <h2>{GRUPOS[g]}</h2>
          <ul>
            {LISTA_TIPOS.filter((t) => TIPOS[t].grupo === g).map((t) => (
              <li key={t}>
                <div>
                  <span className={`punto ${t}`}><Icono n={TIPOS[t].icono} /></span>
                  <span><strong>{TIPOS[t].nombre}</strong><small>{TIPOS[t].ayuda}{TIPOS[t].tope && `. Nunca queda más de ${duracion(TIPOS[t].tope)}`}</small></span>
                  <b>{duracion(TIPOS[t].dura)}</b>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Link className="btn btn-principal btn-icono" href="/?ver=reportar"><Icono n="mas" /> Avisar algo</Link>
    </div>
  );
}
