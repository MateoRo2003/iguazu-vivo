"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { compartir, pedir, textoError, useYo } from "@/lib/cliente";
import { duracion } from "@/lib/textos";
import { LISTA_MEDIOS, MEDIOS, porMedio, TEMAS_NOTICIA, type Medio, type Noticia } from "@/lib/titulares";
import { Icono } from "./Icono";

interface Datos {
  lista: Noticia[];
  hora: number;
}

/** Si justo se están trayendo por primera vez, el primer pedido vuelve vacío: se prueba una vez más. */
async function traer(): Promise<Datos> {
  try {
    return await pedir<Datos>("noticias");
  } catch {
    await new Promise((r) => setTimeout(r, 4000));
    return pedir<Datos>("noticias");
  }
}

function Tarjeta({ n, ahora, primeraVez, alEsconder }: { n: Noticia; ahora: number; primeraVez: boolean; alEsconder: (() => void) | null }) {
  const [seguro, setSeguro] = useState(false);
  const [primera, ...otras] = n.versiones;
  const tema = TEMAS_NOTICIA[n.tema];
  return (
    <article className={`noticia de-${n.tema}`}>
      <span className="noticia-fondo"><Icono n={tema.icono} /></span>
      <p className="noticia-tema"><Icono n={tema.icono} /> {tema.nombre}</p>
      <h2>{primera.titulo}</h2>
      <p><b>{MEDIOS[primera.medio].nombre}</b> · hace {duracion(ahora - primera.fecha)}</p>
      <div className="botones">
        <a className="btn btn-claro btn-icono" href={primera.link} target="_blank" rel="noopener">Leer la nota <Icono n="afuera" /></a>
        <button className="btn btn-linea btn-icono" onClick={() => compartir(primera.titulo, primera.link)}><Icono n="compartir" /> Compartir</button>
      </div>
      {otras.length > 0 && (
        <section className="versiones">
          <h3>También lo cuentan</h3>
          <ul>
            {otras.map((v) => (
              <li key={v.id}>
                <a href={v.link} target="_blank" rel="noopener"><b>{MEDIOS[v.medio].nombre}</b><span>{v.titulo}</span></a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {primeraVez && <p className="desliza"><Icono n="arriba" /> Deslizá para ver la siguiente</p>}
      {alEsconder && (
        <button className="noticia-esconder" onClick={() => (seguro ? alEsconder() : setSeguro(true))}>
          <Icono n="esconder" /> {seguro ? "¿Seguro? Tocá de nuevo" : "Esconder"}
        </button>
      )}
    </article>
  );
}

export function Noticias() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [medio, setMedio] = useState<Medio | null>(null);
  const [yo] = useYo();
  const cinta = useRef<HTMLDivElement>(null);

  const cargar = useCallback(() => traer().then(
    (d) => {
      setDatos(d);
      setError(null);
    },
    (e) => setError(textoError(e)),
  ), []);
  useEffect(() => void cargar(), [cargar]);

  function mover(pasos: number) {
    const c = cinta.current;
    c?.scrollBy({ top: pasos * c.clientHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  async function esconder(n: Noticia) {
    const ids = n.versiones.map((v) => v.id);
    try {
      await pedir("moderar", { accion: "esconder", ids });
      setDatos((d) => d && { ...d, lista: d.lista.filter((x) => !x.versiones.some((v) => ids.includes(v.id))) });
      setError(null);
    } catch (e) {
      setError(textoError(e));
    }
  }

  const lista = porMedio(datos?.lista ?? [], medio);
  return (
    <div className="noticias">
      <h1 className="oculto">Noticias</h1>
      <div className="chips" role="group" aria-label="Qué medio ver">
        <button className="chip" aria-pressed={!medio} onClick={() => setMedio(null)}>Todos</button>
        {LISTA_MEDIOS.map((m) => (
          <button key={m} className="chip" aria-pressed={medio === m} onClick={() => setMedio(m)}>{MEDIOS[m].nombre}</button>
        ))}
      </div>
      {error && (
        <div className="noticias-aviso" role="alert">
          <p>{error}</p>
          {!datos && <button className="btn btn-borde" onClick={cargar}>Probar de nuevo</button>}
        </div>
      )}
      {!datos ? !error && <p className="cargando">Cargando…</p> : (
        <div className="cinta-caja">
          {/* La clave cambia con el filtro: así vuelve a la primera */}
          <div className="cinta" ref={cinta} key={medio ?? "todos"} tabIndex={0} role="region" aria-label="Titulares, de lo más nuevo a lo más viejo">
            {lista.map((n, i) => (
              <Tarjeta key={n.versiones[0].id} n={n} ahora={datos.hora} primeraVez={i === 0 && lista.length > 1} alEsconder={yo?.admin ? () => void esconder(n) : null} />
            ))}
            <div className="noticia final">
              <h2>{lista.length ? "Eso es todo por ahora" : "No hay noticias de este medio por ahora"}</h2>
              <p>
                Mostramos solo los titulares: cada nota se lee en la página de su medio. Se actualizan solos y no incluimos policiales ni accidentes.
              </p>
              <div className="botones">
                {lista.length > 1 && <button className="btn btn-principal" onClick={() => cinta.current?.scrollTo({ top: 0 })}>Volver a la primera</button>}
                <Link className="btn btn-borde" href="/">Ver el mapa</Link>
              </div>
              <p><Link href="/contacto">¿Sos de un medio? Escribinos</Link></p>
            </div>
          </div>
          <div className="flechas">
            <button aria-label="Noticia anterior" onClick={() => mover(-1)}><Icono n="arriba" /></button>
            <button aria-label="Noticia siguiente" onClick={() => mover(1)}><Icono n="abajo" /></button>
          </div>
        </div>
      )}
    </div>
  );
}
