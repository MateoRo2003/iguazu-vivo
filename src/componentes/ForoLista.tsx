"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { pedir, textoError, useAhora } from "@/lib/cliente";
import { claseDe, clasesDe, LISTA_TEMAS, TEMAS, urlFoto, type Publicacion, type Tema } from "@/lib/temas";
import { mayuscula } from "@/lib/textos";
import { MIN } from "@/lib/tipos";
import { Ahora } from "./Ahora";
import { Cabecera } from "./Cabecera";
import { comoTema, Cuando, estadoDe, Reglas, sinCopia, traidas, zonaDe, type Pagina } from "./Foro";
import { Icono } from "./Icono";
import { Renglon, RenglonesCargando } from "./Menu";
import { Solapas, type Solapa } from "./Solapas";

/** Los nombres que no entran en una solapa. */
const CORTOS: Partial<Record<Tema, string>> = { objetos: "Perdidos", trabajo: "Trabajo", puente: "Puente", transito: "Tránsito", avisos: "Avisos" };
const SOLAPAS: Solapa[] = [
  { clave: "todo", texto: "Todo", icono: "todo", href: "/foro" },
  ...LISTA_TEMAS.map((t) => ({ clave: t, texto: CORTOS[t] ?? TEMAS[t].nombre, icono: TEMAS[t].icono, href: `/foro?tema=${t}` })),
];

/** Lo de arriba, que también se ve mientras carga la página. */
const Arriba = ({ tema, escribir }: { tema: Tema | null; escribir: string }) => (
  <>
    <Cabecera titulo="Foro">
      <Link className="btn btn-principal flotante al-final" href={escribir}><Icono n="mas" /> Escribir</Link>
    </Cabecera>
    <Solapas items={SOLAPAS} actual={tema ?? "todo"} etiqueta="Temas" />
  </>
);

export const ListaCargando = () => (
  <div className="con-lado">
    <div className="columna lista-foro"><Arriba tema={null} escribir="/foro/nuevo" /><RenglonesCargando n={7} /></div>
    <Ahora />
  </div>
);

export function ListaForo() {
  const q = useSearchParams();
  const tema = comoTema(q.get("tema"));
  const clase = tema && claseDe(tema, q.get("clase")) ? q.get("clase") : null;
  const clases = tema && clasesDe(tema);
  const elegido = new URLSearchParams({ ...(tema && { tema }), ...(clase && { clase }) }).toString();
  return (
    <div className="con-lado">
      <div className="columna lista-foro">
        <Arriba tema={tema} escribir={elegido ? `/foro/nuevo?${elegido}` : "/foro/nuevo"} />
        {clases && (
          <nav className="chips" aria-label={TEMAS[tema].nombre}>
            <Link className="chip" href={`/foro?tema=${tema}`} replace scroll={false} aria-current={clase ? undefined : "page"}>Todo</Link>
            {Object.entries(clases).map(([c, { varios }]) => (
              <Link key={c} className="chip" href={`/foro?tema=${tema}&clase=${c}`} replace scroll={false} aria-current={clase === c ? "page" : undefined}>
                {varios.replace(" trabajo", "")}
              </Link>
            ))}
          </nav>
        )}
        {/* Al cambiar de tema se arranca de cero */}
        <Publicaciones key={elegido} clave={elegido} mezclado={!tema} />
        <Reglas />
      </div>
      <Ahora />
    </div>
  );
}

/** Lo que llega va en su lugar: pudo haber algo nuevo arriba mientras se leía una publicación. */
function juntar(antes: Pagina | null, llega: Pagina, desde: number): Pagina {
  if (!antes) return llega;
  const ids = new Set(llega.posts.map((p) => p.id));
  const otras = antes.posts.filter((p) => !ids.has(p.id));
  if (desde) return { posts: [...otras, ...llega.posts], sigue: llega.sigue };
  const ultima = llega.posts.at(-1)?.creado ?? -Infinity;
  const abajo = otras.filter((p) => p.creado < ultima);
  return { posts: [...llega.posts, ...abajo], sigue: abajo.length ? antes.sigue : llega.sigue };
}

/** `clave` son los filtros, como van en la dirección. `mezclado`: hay de todos los temas, y el ícono dice de cuál es cada una. */
function Publicaciones({ clave, mezclado }: { clave: string; mezclado: boolean }) {
  const [lista, setLista] = useState<Pagina | null>(() => traidas.get(clave) ?? null);
  const [error, setError] = useState<{ que: string; desde: number } | null>(null);
  const [trayendo, setTrayendo] = useState(false);
  const ahora = useAhora();

  const cargar = useCallback(
    (desde: number) =>
      pedir<Pagina>(`foro?${clave}&desde=${desde}${sinCopia()}`).then(
        (d) => {
          const junta = juntar(traidas.get(clave) ?? null, d, desde);
          traidas.set(clave, { ...junta, cuando: Date.now() });
          setLista(junta);
          setError(null);
        },
        (e) => setError({ que: textoError(e), desde }),
      ),
    [clave],
  );
  useEffect(() => {
    if (Date.now() - (traidas.get(clave)?.cuando ?? 0) > MIN) void cargar(0);
  }, [clave, cargar]);

  async function traer(desde: number) {
    setTrayendo(true);
    await cargar(desde);
    setTrayendo(false);
  }

  if (!lista && !error) return <RenglonesCargando n={7} />;
  return (
    <>
      {lista?.posts.length === 0 && <p className="vacio">Todavía no hay nada acá.</p>}
      {lista && lista.posts.length > 0 && (
        <ul className="renglones">{lista.posts.map((p) => <Fila key={p.id} p={p} ahora={ahora} mezclado={mezclado} />)}</ul>
      )}
      {error ? (
        <div className="fallo">
          <p className="error" role="alert">{error.que}</p>
          <button className="btn btn-borde chico" disabled={trayendo} onClick={() => traer(error.desde)}>{trayendo ? "Probando…" : "Probar de nuevo"}</button>
        </div>
      ) : (
        lista && lista.sigue !== null && <button className="btn btn-borde ver-mas" disabled={trayendo} onClick={() => traer(lista.sigue!)}>{trayendo ? "Cargando…" : "Ver más"}</button>
      )}
    </>
  );
}

const Cuantas = ({ n }: { n: number }) => <span className="cuantas"><Icono n="foro" /> {n}<span className="oculto">{n === 1 ? " respuesta" : " respuestas"}</span></span>;

/**
 * De algo perdido o de un trabajo importan en qué quedó y dónde. De lo demás, quién lo escribió; si es anónimo, de dónde es.
 */
export function Fila({ p, ahora, mezclado, enRevision }: { p: Publicacion; ahora: number; mezclado: boolean; enRevision?: boolean }) {
  const estado = estadoDe(p);
  const zona = zonaDe(p.lugar);
  const { icono, nombre } = TEMAS[p.tema];
  const cuantas = p.comentarios > 0 && <Cuantas n={p.comentarios} />;
  const dato = estado ? zona : p.autor === "Anónimo" && zona ? mayuscula(zona) : p.autor;
  return (
    <Renglon
      href={`/foro/${p.id}`}
      icono={mezclado ? icono : undefined}
      titulo={<>{mezclado && <span className="oculto">{nombre}: </span>}{p.titulo}</>}
      detalle={
        <>
          <span className="extracto solo-ancho">{p.texto}</span>
          <span className={p.resuelto ? "dato ya" : "dato"}>
            {enRevision && <><b className="en-revision">En revisión</b>, </>}
            {estado && <><b>{estado}</b>, </>}
            {dato && `${dato}, `}
            <Cuando t={p.creado} ahora={ahora} />
            {p.fotos.length > 0 && cuantas && <> {cuantas}</>}
          </span>
        </>
      }
      valor={cuantas || null}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- la foto ya viene achicada */}
      {p.fotos.length > 0 && <img className="mini" src={urlFoto(p.id, "mini")} alt="" width={64} height={64} loading="lazy" />}
    </Renglon>
  );
}
