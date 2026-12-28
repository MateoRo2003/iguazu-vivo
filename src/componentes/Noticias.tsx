"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { compartir, pedir, textoError, useAhora, useYo } from "@/lib/cliente";
import { MIN } from "@/lib/tipos";
import { cuandoSalio, grita, intercalar, LISTA_MEDIOS, MEDIOS, porMedio, sinCortes, TEMAS_NOTICIA, type Medio, type Noticia, type Version } from "@/lib/titulares";
import { Icono } from "./Icono";
import { Solapas } from "./Solapas";

interface Datos {
  lista: Noticia[];
  videos: Noticia[];
}
/** Lo que se eligió ver. null es todo. */
type Cual = Medio | "videos" | null;

const SOLAPAS = [
  { clave: "todas", texto: "Todas", href: "/noticias" },
  { clave: "videos", texto: "Videos", href: "/noticias?medio=videos" },
  ...LISTA_MEDIOS.map((m) => ({ clave: m, texto: MEDIOS[m].nombre, href: `/noticias?medio=${m}` })),
];

const idDe = (n: Noticia) => n.versiones[0].id;
const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ===== Traerlas =====

/** Si justo se están trayendo por primera vez, el primer pedido vuelve vacío: se prueba una vez más. */
async function traer(): Promise<Datos> {
  try {
    return await pedir<Datos>("noticias");
  } catch {
    await new Promise((r) => setTimeout(r, 4000));
    return pedir<Datos>("noticias");
  }
}

/** Lo último que llegó y la que se estaba viendo: al volver de otra pantalla aparece al instante, y donde se la dejó. */
let ultimo: { datos: Datos; llego: number } | null = null;
let vista: { cual: Cual; id: string } | null = null;
const VIEJO = 10 * MIN;

function useNoticias() {
  const [datos, setDatos] = useState(() => ultimo?.datos ?? null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const d = await traer();
      ultimo = { datos: d, llego: Date.now() };
      setDatos(d);
      setError(null);
    } catch (e) {
      if (!ultimo) setError(textoError(e));
    }
  }, []);

  // Al abrir, y al volver después de un rato. A quien ya bajó no se le cambia la lista
  useEffect(() => {
    const siHaceFalta = () => {
      const enLaPrimera = !document.querySelector(".cinta")?.scrollTop;
      if (!ultimo || (!document.hidden && enLaPrimera && Date.now() - ultimo.llego > VIEJO)) void cargar();
    };
    siHaceFalta();
    document.addEventListener("visibilitychange", siHaceFalta);
    return () => document.removeEventListener("visibilitychange", siHaceFalta);
  }, [cargar]);

  const reintentar = () => {
    setError(null);
    void cargar();
  };
  /** Solo quien administra. */
  const esconder = async (n: Noticia) => {
    const ids = n.versiones.map((v) => v.id);
    await pedir("moderar", { accion: "esconder", ids });
    const quedan = (l: Noticia[]) => l.filter((x) => !x.versiones.some((v) => ids.includes(v.id)));
    const { datos: antes, llego } = ultimo!;
    ultimo = { datos: { lista: quedan(antes.lista), videos: quedan(antes.videos) }, llego };
    setDatos(ultimo.datos);
  };
  return { datos, error, reintentar, esconder };
}

// ===== Cada una, a pantalla entera =====

/** Reproducir solo gasta datos y se mueve: no se hace si la persona pidió lo contrario en su teléfono. */
const puedeSolo = () => !quieto() && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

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
      <img src={url} alt="" loading="lazy" decoding="async" onError={alFallar} />
    </div>
  );
}

/** El segundo toque confirma. Si no llega, el botón vuelve a como estaba. */
function Esconder({ hacer }: { hacer(): Promise<void> }) {
  const [paso, setPaso] = useState<"nada" | "seguro" | "va" | "fallo">("nada");
  useEffect(() => {
    if (paso !== "seguro" && paso !== "fallo") return;
    const t = setTimeout(() => setPaso("nada"), 5000);
    return () => clearTimeout(t);
  }, [paso]);
  const tocar = () => {
    if (paso !== "seguro") return setPaso("seguro");
    setPaso("va");
    hacer().catch(() => setPaso("fallo"));
  };
  return (
    <button type="button" className="btn btn-linea esconder" disabled={paso === "va"} aria-label={paso === "nada" ? "Esconder esta noticia" : undefined} onClick={tocar}>
      {paso === "nada" ? <Icono n="esconder" /> : <span role="status">{{ seguro: "¿Esconder?", va: "Escondiendo…", fallo: "No se pudo" }[paso]}</span>}
    </button>
  );
}

interface DeTarjeta {
  n: Noticia;
  ahora: number;
  /** Es la que se está viendo: la única que reproduce. */
  activa: boolean;
  sonido: Sonido;
  /** La primera cuenta que hay más abajo. */
  primera: boolean;
  /** null si no administra. */
  alEsconder: (() => Promise<void>) | null;
}
function Tarjeta({ n, ahora, activa, sonido, primera, alEsconder }: DeTarjeta) {
  const [rota, setRota] = useState(false);
  const [v, ...otras] = n.versiones;
  const tema = TEMAS_NOTICIA[n.tema];
  return (
    <article className={`noticia de-${n.tema} ${v.video ? "con-video" : ""} ${grita(v.titulo) ? "grita" : ""}`} data-id={v.id}>
      {v.video ? <Video video={v.video} titulo={v.titulo} activa={activa} sonido={sonido} />
        : v.foto && !rota ? <Foto url={v.foto} alFallar={() => setRota(true)} />
          : <span className="noticia-fondo"><Icono n={tema.icono} /></span>}
      <p className="noticia-tema"><Icono n={tema.icono} /> {tema.nombre}</p>
      <h2>{sinCortes(v.titulo)}</h2>
      <p><b>{MEDIOS[v.medio].nombre}</b>, <time dateTime={new Date(v.fecha).toISOString()}>{cuandoSalio(v.fecha, ahora)}</time></p>
      <div className="botones">
        <a className="btn btn-claro" href={v.link} target="_blank" rel="noopener">{v.video ? "YouTube" : "Leer la nota"} <Icono n="afuera" /></a>
        <button type="button" className="btn btn-linea" onClick={() => compartir(v.titulo, v.link)}><Icono n="compartir" /> Compartir</button>
        {alEsconder && <Esconder hacer={alEsconder} />}
      </div>
      {otras.length > 0 && (
        <section className="versiones">
          <h3>También lo {otras.length > 1 ? "cuentan" : "cuenta"}</h3>
          <ul>
            {otras.map((o) => (
              <li key={o.id}><a href={o.link} target="_blank" rel="noopener"><b>{MEDIOS[o.medio].nombre}</b><span>{o.titulo}</span></a></li>
            ))}
          </ul>
        </section>
      )}
      {primera && <p className="desliza"><Icono n="arriba" /> Deslizá para ver la siguiente</p>}
    </article>
  );
}

/** Una por pantalla: se pasa de una a otra deslizando. */
function Cinta({ datos, cual, esconder }: { datos: Datos; cual: Cual; esconder: ((n: Noticia) => Promise<void>) | null }) {
  const ahora = useAhora();
  const cinta = useRef<HTMLDivElement>(null);
  const [activa, setActiva] = useState<string | null>(null);
  const [quiere, setQuiere] = useState(false);
  const medio = cual === "videos" ? null : cual;
  const lista = useMemo(() => (cual === "videos" ? datos.videos : intercalar(porMedio(datos.lista, cual), porMedio(datos.videos, cual))), [datos, cual]);

  useEffect(() => {
    const c = cinta.current!;
    if (vista?.cual === cual) [...c.children].find((t) => (t as HTMLElement).dataset.id === vista!.id)?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [cual]);
  useEffect(() => {
    const c = cinta.current!;
    const o = new IntersectionObserver((es) => {
      const id = (es.find((x) => x.isIntersecting)?.target as HTMLElement | undefined)?.dataset.id;
      if (!id) return;
      setActiva(id);
      vista = { cual, id };
    }, { root: c, threshold: 0.6 });
    for (const t of c.children) o.observe(t);
    return () => o.disconnect();
  }, [lista, cual]);

  const mover = (pasos: number) => {
    const c = cinta.current!;
    c.scrollBy({ top: pasos * c.clientHeight, behavior: quieto() ? "instant" : "smooth" });
  };
  return (
    <div className="cinta-caja">
      <div className="cinta" ref={cinta} tabIndex={0} role="region" aria-label="Noticias, de la más nueva a la más vieja">
        {lista.map((n, i) => (
          <Tarjeta
            key={idDe(n)} n={n} ahora={ahora} activa={activa === idDe(n)} sonido={{ quiere, cambiar: setQuiere }}
            primera={i === 0 && lista.length > 1} alEsconder={esconder && (() => esconder(n))}
          />
        ))}
        <div className="noticia final">
          <h2>{lista.length ? "Eso es todo por ahora" : `Por ahora no hay ${cual === "videos" ? "videos" : medio ? "noticias de este medio" : "noticias"}`}</h2>
          <p>Las notas, las fotos y los videos son de cada medio, y se leen en su página. No mostramos policiales ni accidentes.</p>
          <div className="botones">
            {lista.length > 1 && <button type="button" className="btn btn-principal" onClick={() => cinta.current!.scrollTo({ top: 0, behavior: "instant" })}>Volver a la primera</button>}
            {medio && <a className="btn btn-borde" href={MEDIOS[medio].sitio} target="_blank" rel="noopener">Ver más en su página</a>}
          </div>
          <p className="nota">¿Sos de un medio? <Link href="/contacto">Escribinos</Link></p>
        </div>
      </div>
      <div className="flechas">
        <button type="button" aria-label="Noticia anterior" onClick={() => mover(-1)}><Icono n="arriba" /></button>
        <button type="button" aria-label="Noticia siguiente" onClick={() => mover(1)}><Icono n="abajo" /></button>
      </div>
    </div>
  );
}

const Eleccion = ({ cual }: { cual: Cual }) => <Solapas items={SOLAPAS} actual={cual ?? "todas"} etiqueta="Qué noticias ver" />;
const Cargando = () => <p className="noticias-aviso" role="status">Cargando las noticias…</p>;

/** Lo que se ve hasta saber qué solapa pide la dirección. */
export const NoticiasCargando = () => <><Eleccion cual={null} /><Cargando /></>;

export function Noticias() {
  const pedida = useSearchParams().get("medio");
  const cual: Cual = pedida === "videos" ? pedida : LISTA_MEDIOS.find((m) => m === pedida) ?? null;
  const { datos, error, reintentar, esconder } = useNoticias();
  const [yo] = useYo();
  return (
    <>
      <Eleccion cual={cual} />
      {error ? (
        <div className="noticias-aviso" role="alert">
          <p>{error.replace(/ Probá de nuevo\.$/, "")}</p>
          <button type="button" className="btn btn-borde" onClick={reintentar}>Probar de nuevo</button>
        </div>
      ) : datos ? <Cinta key={cual ?? "todas"} datos={datos} cual={cual} esconder={yo?.admin ? esconder : null} /> : <Cargando />}
    </>
  );
}
