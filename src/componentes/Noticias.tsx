"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { compartir, pedir, textoError, useYo } from "@/lib/cliente";
import { duracion } from "@/lib/textos";
import { intercalar, LISTA_MEDIOS, MEDIOS, porMedio, TEMAS_NOTICIA, type Medio, type Noticia, type Version } from "@/lib/titulares";
import { Icono } from "./Icono";

interface Datos {
  lista: Noticia[];
  videos: Noticia[];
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

/** Reproducir solo gasta datos y se mueve: no se hace si la persona pidió lo contrario en su teléfono. */
const puedeSolo = () =>
  !matchMedia("(prefers-reduced-motion: reduce)").matches && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

const YOUTUBE = "https://www.youtube-nocookie.com";
const ANDANDO = 1;
const EN_PAUSA = 2;

interface Sonido {
  quiere: boolean;
  cambiar(quiere: boolean): void;
}

/**
 * El reproductor de YouTube, sin nada encima. Siempre arranca sin sonido, que es lo único que dejan los navegadores.
 * Si la persona ya lo activó en otro video, se prende apenas empieza a andar.
 */
function Video({ video, titulo, activa, sonido }: { video: NonNullable<Version["video"]>; titulo: string; activa: boolean; sonido: Sonido }) {
  const marco = useRef<HTMLIFrameElement>(null);
  const { quiere, cambiar } = sonido;
  const alEmpezar = useRef(quiere);
  useEffect(() => {
    alEmpezar.current = quiere;
  }, [quiere]);
  const mandar = (func: string) => marco.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), YOUTUBE);

  useEffect(() => {
    if (!activa) return;
    let prendido = 0;
    const oir = (e: MessageEvent) => {
      if (e.origin !== YOUTUBE || e.source !== marco.current?.contentWindow || typeof e.data !== "string") return;
      let estado: unknown;
      try {
        estado = JSON.parse(e.data)?.info?.playerState;
      } catch {
        return;
      }
      if (estado === ANDANDO && !prendido && alEmpezar.current) {
        prendido = Date.now();
        mandar("unMute");
      } else if (estado === EN_PAUSA && prendido && Date.now() - prendido < 1500) {
        // El navegador lo frenó por el sonido: mejor que siga andando callado
        mandar("mute");
        mandar("playVideo");
        cambiar(false);
      }
    };
    addEventListener("message", oir);
    return () => removeEventListener("message", oir);
  }, [activa, cambiar]);

  // eslint-disable-next-line @next/next/no-img-element -- la tapa la sirve YouTube
  const tapa = <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" loading="lazy" />;
  if (!activa) return <div className="noticia-media">{tapa}</div>;
  const solo = puedeSolo() ? "1" : "0";
  const opciones = new URLSearchParams({ autoplay: solo, mute: solo, playsinline: "1", loop: "1", playlist: video.id, rel: "0", enablejsapi: "1", origin: location.origin });
  const escuchar = () => marco.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: video.id }), YOUTUBE);
  return (
    <>
      <div className={`noticia-media ${video.vertical ? "" : "apaisado"}`}>
        {!video.vertical && tapa}
        <iframe ref={marco} onLoad={escuchar} src={`${YOUTUBE}/embed/${video.id}?${opciones}`} title={titulo} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      </div>
      {solo === "1" && (
        <button className="noticia-sonido" aria-pressed={quiere} onClick={() => { mandar(quiere ? "mute" : "unMute"); cambiar(!quiere); }}>
          <Icono n={quiere ? "sonido" : "silencio"} /> {quiere ? "Con sonido" : "Activar sonido"}
        </button>
      )}
    </>
  );
}

function Foto({ url, alFallar }: { url: string; alFallar(): void }) {
  return (
    <div className="noticia-media">
      {/* eslint-disable-next-line @next/next/no-img-element -- se carga desde la página del medio, no se copia */}
      <img src={url} alt="" loading="lazy" onError={alFallar} />
    </div>
  );
}

function Tarjeta({ n, ahora, activa, sonido, primeraVez, alEsconder }: { n: Noticia; ahora: number; activa: boolean; sonido: Sonido; primeraVez: boolean; alEsconder: (() => void) | null }) {
  const [seguro, setSeguro] = useState(false);
  const [rota, setRota] = useState(false);
  const [primera, ...otras] = n.versiones;
  const tema = TEMAS_NOTICIA[n.tema];
  return (
    <article className={`noticia de-${n.tema} ${primera.video ? "con-video" : ""}`} data-id={primera.id}>
      {primera.video ? <Video video={primera.video} titulo={primera.titulo} activa={activa} sonido={sonido} />
        : primera.foto && !rota ? <Foto url={primera.foto} alFallar={() => setRota(true)} />
          : <span className="noticia-fondo"><Icono n={tema.icono} /></span>}
      <p className="noticia-tema"><Icono n={tema.icono} /> {tema.nombre}</p>
      <h2>{primera.titulo}</h2>
      <p><b>{MEDIOS[primera.medio].nombre}</b> · hace {duracion(ahora - primera.fecha)}</p>
      <div className="botones">
        <a className="btn btn-claro btn-icono" href={primera.link} target="_blank" rel="noopener">{primera.video ? "YouTube" : "Leer la nota"} <Icono n="afuera" /></a>
        <button className="btn btn-linea btn-icono" onClick={() => compartir(primera.titulo, primera.link)}><Icono n="compartir" /> Compartir</button>
        {alEsconder && (
          <button className="btn btn-linea btn-icono esconder" aria-label="Esconder esta noticia" onClick={() => (seguro ? alEsconder() : setSeguro(true))}>
            {seguro ? "¿Esconder?" : <Icono n="esconder" />}
          </button>
        )}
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
    </article>
  );
}

export function Noticias() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [medio, setMedio] = useState<Medio | "videos" | null>(null);
  /** La tarjeta que se está viendo: es la única que reproduce. */
  const [activa, setActiva] = useState<string | null>(null);
  const [quiere, setQuiere] = useState(false);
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
    const queda = (x: Noticia) => !x.versiones.some((v) => ids.includes(v.id));
    try {
      await pedir("moderar", { accion: "esconder", ids });
      setDatos((d) => d && { ...d, lista: d.lista.filter(queda), videos: d.videos.filter(queda) });
      setError(null);
    } catch (e) {
      setError(textoError(e));
    }
  }

  const lista = useMemo(() => {
    if (!datos) return [];
    if (medio === "videos") return datos.videos;
    return intercalar(porMedio(datos.lista, medio), porMedio(datos.videos, medio));
  }, [datos, medio]);
  useEffect(() => {
    const c = cinta.current;
    if (!c) return;
    const o = new IntersectionObserver((es) => {
      const e = es.find((x) => x.isIntersecting);
      if (e) setActiva((e.target as HTMLElement).dataset.id ?? null);
    }, { root: c, threshold: 0.6 });
    for (const t of c.children) o.observe(t);
    return () => o.disconnect();
  }, [lista]);
  return (
    <div className="noticias">
      <h1 className="oculto">Noticias</h1>
      <div className="chips" role="group" aria-label="Qué medio ver">
        <button className="chip" aria-pressed={!medio} onClick={() => setMedio(null)}>Todos</button>
        <button className="chip" aria-pressed={medio === "videos"} onClick={() => setMedio("videos")}><Icono n="video" /> Videos</button>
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
              <Tarjeta key={n.versiones[0].id} n={n} ahora={datos.hora} activa={activa === n.versiones[0].id} sonido={{ quiere, cambiar: setQuiere }} primeraVez={i === 0 && lista.length > 1} alEsconder={yo?.admin ? () => void esconder(n) : null} />
            ))}
            <div className="noticia final">
              <h2>{lista.length ? "Eso es todo por ahora" : "No hay nada de esto por ahora"}</h2>
              <p>
                Las notas, las fotos y los videos son de cada medio: acá ves el titular y lo demás se lee en su página. Se actualizan solos y no incluimos policiales ni accidentes.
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
