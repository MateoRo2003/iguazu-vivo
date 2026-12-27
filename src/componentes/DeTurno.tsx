"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { comoLlegar, lugarPorId } from "@/lib/lugares";
import { MIN } from "@/lib/tipos";
import { diaCorto, FARMACIAS, hastaCuando, llamarA, turnosDesde, type Farmacia, type Meses } from "@/lib/turnos";
import { Icono } from "./Icono";

const SE_VEN = 7;
const verEnMapa = (f: Farmacia) => `/?${new URLSearchParams({ ver: "sitio", id: f.sitio })}`;

/** La que atiende ahora y las que siguen. Se corrige sola a las 8, aunque la página quede abierta. */
export function DeTurno({ meses, cargado }: { meses: Meses; cargado: number }) {
  const [ahora, setAhora] = useState(cargado);
  const [todos, setTodos] = useState(false);
  useEffect(() => {
    const mirar = () => setAhora(Date.now());
    const cada = setInterval(mirar, MIN);
    document.addEventListener("visibilitychange", mirar);
    return () => {
      clearInterval(cada);
      document.removeEventListener("visibilitychange", mirar);
    };
  }, []);

  const turnos = turnosDesde(meses, ahora);
  const hoy = turnos[0]?.desde <= ahora ? turnos[0] : null;
  const siguen = hoy ? turnos.slice(1) : turnos;
  const f: Farmacia | null = hoy && FARMACIAS[hoy.farmacia];
  return (
    <>
      {hoy && f ? (
        <section className="tarjeta de-turno">
          <p className="nota"><b>Ahora</b>, {hastaCuando(hoy, ahora)}</p>
          <h2>{f.nombre}</h2>
          <p>{f.direccion}</p>
          <div className="botones">
            <a className="btn btn-principal btn-icono" href={comoLlegar(lugarPorId(f.sitio)!)} target="_blank" rel="noopener noreferrer"><Icono n="ida" /> Cómo llegar</a>
            {f.tel && <a className="btn btn-borde btn-icono" href={llamarA(f.tel)}><Icono n="telefono" /> Llamar</a>}
            <Link className="btn btn-borde btn-icono" href={verEnMapa(f)}><Icono n="mapa" /> Ver en el mapa</Link>
          </div>
          <p className="nota">{f.tel ? "Llamá antes de ir, por si hubo un cambio." : "No tenemos su teléfono. Puede haber cambios de último momento."}</p>
        </section>
      ) : (
        <p className="caja">Todavía no tenemos cargado quién está de turno hoy.</p>
      )}
      {siguen.length > 0 && (
        <section className="grupo">
          <h2>Próximos turnos</h2>
          <ul>
            {siguen.slice(0, todos ? undefined : SE_VEN).map((t) => (
              <li key={t.dia}>
                <Link href={verEnMapa(FARMACIAS[t.farmacia])}>
                  <Icono n="farmacia" />
                  <span><strong>{FARMACIAS[t.farmacia].nombre}</strong><small>{FARMACIAS[t.farmacia].direccion}</small></span>
                  <b>{diaCorto(t.dia)}</b>
                </Link>
              </li>
            ))}
          </ul>
          {!todos && siguen.length > SE_VEN && <button className="enlace" onClick={() => setTodos(true)}>Ver los {siguen.length} días cargados</button>}
        </section>
      )}
      <p className="nota">Cada turno va de las 8 de la mañana a las 8 del día siguiente.</p>
    </>
  );
}
