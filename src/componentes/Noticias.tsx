"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { compartir, pedir, textoError, useAhora, useYo } from "@/lib/cliente";
import { MIN } from "@/lib/tipos";
import { cuandoSalio, formaEnNombre, grita, intercalar, LISTA_MEDIOS, MEDIOS, miniatura, porMedio, sinCortes, type Medio, type Noticia, type Version } from "@/lib/titulares";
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
/** Las notas van en tandas de seis, y entre una y otra entra un video. */
const TANDA = 6;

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

/** Ancho dividido alto de las fotos que ya se midieron. */
const formas = new Map<string, number>();
const formaDe = (foto: string) => formas.get(foto) ?? formaEnNombre(foto);

/** Averigua la forma de una foto grande antes de mostrarla: así la página no salta cuando llega. Si tarda, no se espera más. */
const medir = (foto?: string) => new Promise<void>((listo) => {
  if (!foto || formaDe(foto)) return listo();
  const i = new Image();
  const mirar = () => {
    if (i.naturalWidth) formas.set(foto, i.naturalWidth / i.naturalHeight);
    return Boolean(i.naturalWidth);
  };
  const fin = () => {
    mirar();
    clearInterval(reloj);
    clearTimeout(tope);
    listo();
  };
  const reloj = setInterval(() => mirar() && fin(), 40);
  const tope = setTimeout(fin, 1000);
  i.onload = i.onerror = fin;
  i.src = foto;
});
const fotoPrincipal = (d: Datos, m: Medio | null) => porMedio(d.lista, m)[0]?.versiones[0].foto;

/** Lo último que llegó: al volver de otra pantalla la lista aparece al instante, y donde se la dejó. */
let ultimo: { datos: Datos; llego: number } | null = null;
const VIEJO = 10 * MIN;

/** `medio` es el que se está viendo: la foto de su primera nota se mide antes de mostrar nada. */
function useNoticias(medio: Medio | null) {
  const [datos, setDatos] = useState(() => ultimo?.datos ?? null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const d = await traer();
      await medir(fotoPrincipal(d, medio));
      ultimo = { datos: d, llego: Date.now() };
      setDatos(d);
      setError(null);
      // Las de las otras solapas, para cuando se elijan
      for (const m of [null, ...LISTA_MEDIOS]) void medir(fotoPrincipal(d, m));
    } catch (e) {
      if (!ultimo) setError(textoError(e));
    }
  }, [medio]);

  // Al abrir, y al volver después de un rato. A quien está leyendo más abajo no se le cambia la lista
  useEffect(() => {
    const siHaceFalta = () => {
      if (!ultimo || (!document.hidden && scrollY < innerHeight && Date.now() - ultimo.llego > VIEJO)) void cargar();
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

// ===== Cada una =====

/** Lo que miden en la hoja de estilos: con eso el navegador elige entre la chica y la grande. */
const ANCHO = { abre: "(min-width: 638px) 320px, 132px", lista: "132px" };

/** Se carga desde la página del medio, no se copia. Si no llega, el texto ocupa su lugar. */
function Foto({ url, principal, abre }: { url: string } & Lugar) {
  const chica = principal ? null : miniatura(url);
  const [conChica, setConChica] = useState(Boolean(chica));
  const [rota, setRota] = useState(false);
  const [forma, setForma] = useState(() => (principal ? formaDe(url) : null));
  if (rota) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- la sirve el medio
    <img
      className={`noticia-foto ${forma && forma < 1 ? "parada" : ""}`}
      src={url} alt="" decoding="async" loading={principal ? "eager" : "lazy"} fetchPriority={principal ? "high" : undefined}
      {...(chica && conChica && { srcSet: `${chica.url} ${chica.ancho}w, ${url} ${chica.anchoGrande}w`, sizes: ANCHO[abre ? "abre" : "lista"] })}
      style={principal ? { "--forma": forma ?? 1.5 } as CSSProperties : undefined}
      onError={() => (chica && conChica ? setConChica(false) : setRota(true))}
      // Una parada recortada como apaisada se come las caras: vale la pena moverla
      onLoad={({ currentTarget: i }) => principal && !forma && i.naturalWidth < i.naturalHeight && setForma(i.naturalWidth / i.naturalHeight)}
    />
  );
}

const ENLAZAR = new Intl.ListFormat("es-AR");
/** Los otros medios que contaron lo mismo, cada uno con el enlace a su nota. */
function TambienEn({ otras }: { otras: Version[] }) {
  let i = 0;
  return (
    <p>
      También lo {otras.length > 1 ? "cuentan" : "cuenta"}{" "}
      {ENLAZAR.formatToParts(otras.map((v) => MEDIOS[v.medio].nombre)).map(({ type, value }, k) => {
        if (type === "literal") return value;
        const v = otras[i++];
        return <a key={k} href={v.link} target="_blank" rel="noopener" title={v.titulo}>{value}</a>;
      })}
    </p>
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
    <button type="button" className="noticia-boton" disabled={paso === "va"} aria-label={paso === "nada" ? "Esconder esta noticia" : undefined} onClick={tocar}>
      {paso === "nada" ? <Icono n="esconder" /> : <span className="error" role="status">{{ seguro: "¿Esconder?", va: "Escondiendo…", fallo: "No se pudo" }[paso]}</span>}
    </button>
  );
}

/** Dónde está en la portada. */
interface Lugar {
  principal?: boolean;
  /** La primera de una columna: con lugar, lleva la foto grande. */
  abre?: boolean;
}
interface DeNoticia {
  n: Noticia;
  ahora: number;
  /** En la solapa de un medio no hace falta repetir cuál es. */
  sinMedio: boolean;
  alEsconder: (() => Promise<void>) | null;
}

/** Quién la contó y cuándo, y lo que se puede hacer con ella además de abrirla. */
function Pie({ n, ahora, sinMedio, alEsconder, aviso }: DeNoticia & { aviso?: string }) {
  const [v, ...otras] = n.versiones;
  const cuando = <time dateTime={new Date(v.fecha).toISOString()}>{cuandoSalio(v.fecha, ahora)}</time>;
  return (
    <>
      <div className="noticia-datos">
        <p>{aviso}{sinMedio ? cuando : <>{MEDIOS[v.medio].nombre}, {cuando}</>}</p>
        {v.video && <p><a href={v.link} target="_blank" rel="noopener">Ver en YouTube</a></p>}
        {otras.length > 0 && <TambienEn otras={otras} />}
      </div>
      <div className="noticia-acciones">
        <button type="button" className="noticia-boton" aria-label={`Compartir: ${v.titulo}`} onClick={() => compartir(v.titulo, v.link)}>
          <Icono n="compartir" /><span className="noticia-rotulo">Compartir</span>
        </button>
        {alEsconder && <Esconder hacer={alEsconder} />}
      </div>
    </>
  );
}

const largoDe = (titulo: string) => (titulo.length > 95 ? "largo" : titulo.length < 50 ? "corto" : "");

/** Todo el renglón lleva a la nota: el enlace es el titular, y se estira hasta los bordes. */
function Nota({ principal, abre, ...x }: DeNoticia & Lugar) {
  const [v] = x.n.versiones;
  return (
    <article className={`noticia ${principal ? `noticia-principal ${largoDe(v.titulo)}` : abre ? "noticia-abre" : ""} ${grita(v.titulo) ? "grita" : ""}`}>
      <h2><a href={v.link} target="_blank" rel="noopener" aria-describedby="a-donde-lleva">{sinCortes(v.titulo)}</a></h2>
      {v.foto && <Foto key={v.foto} url={v.foto} principal={principal} abre={abre} />}
      <Pie {...x} />
    </article>
  );
}

const YOUTUBE = "https://www.youtube-nocookie.com";
const comoMover = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth");

/** El reproductor de YouTube, sin nada encima. Se carga recién cuando la persona lo pide, y por eso arranca con sonido. */
function Reproductor({ id, titulo }: { id: string; titulo: string }) {
  const marco = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    marco.current!.focus({ preventScroll: true });
    marco.current!.scrollIntoView({ block: "nearest", behavior: comoMover() });
  }, []);
  const opciones = new URLSearchParams({ autoplay: "1", playsinline: "1", rel: "0", hl: "es-419", enablejsapi: "1", origin: location.origin });
  // Algunos teléfonos no hacen caso a autoplay, pero sí a que se lo pidan
  const empezar = () => marco.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func: "playVideo", args: [] }), YOUTUBE);
  return (
    <iframe
      ref={marco} className="noticia-marco" src={`${YOUTUBE}/embed/${id}?${opciones}`} title={titulo} onLoad={empezar}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
    />
  );
}

/** La tapa que sirve YouTube. La grande no siempre está: en su lugar manda una gris de 120 px. */
function Tapa({ id }: { id: string }) {
  const [cual, setCual] = useState<"hq720" | "hqdefault" | null>("hq720");
  const otra = () => setCual(cual === "hq720" ? "hqdefault" : null);
  // eslint-disable-next-line @next/next/no-img-element -- la sirve YouTube
  return cual && <img src={`https://i.ytimg.com/vi/${id}/${cual}.jpg`} alt="" loading="lazy" decoding="async" onError={otra} onLoad={(e) => e.currentTarget.naturalWidth <= 120 && otra()} />;
}

function Video({ andando, alTocar, enVideos, ...x }: DeNoticia & { andando: boolean; alTocar(): void; enVideos: boolean }) {
  const [v] = x.n.versiones;
  const { id, vertical } = v.video!;
  return (
    <article className={`noticia noticia-video ${vertical ? "noticia-vertical" : ""} ${andando ? "andando" : ""} ${grita(v.titulo) ? "grita" : ""}`}>
      {andando ? <Reproductor id={id} titulo={v.titulo} /> : (
        <button type="button" className="noticia-tapa" aria-label={`Reproducir el video: ${v.titulo}`} onClick={alTocar}>
          <span className="noticia-marco"><Tapa id={id} /><span className="noticia-play"><Icono n="reproducir" /></span></span>
        </button>
      )}
      <h2>{sinCortes(v.titulo)}</h2>
      <Pie {...x} aviso={enVideos ? undefined : x.sinMedio ? "Video, " : "Video de "} />
    </article>
  );
}

// ===== La portada =====

const idDe = (n: Noticia) => n.versiones[0].id;
const esVideo = (n: Noticia) => Boolean(n.versiones[0].video);

/** Las notas seguidas van juntas, hasta completar la tanda. Cada video, solo. */
function enBloques(lista: Noticia[]): Noticia[][] {
  const bloques: Noticia[][] = [];
  for (const n of lista) {
    const ultimo = bloques.at(-1);
    if (ultimo && !esVideo(n) && !esVideo(ultimo[0]) && ultimo.length < TANDA) ultimo.push(n);
    else bloques.push([n]);
  }
  return bloques;
}

/** Dos columnas, si entran: se lee una y después la otra. Las dos abren con foto grande, o ninguna. */
function Tanda({ notas, dibujar }: { notas: Noticia[]; dibujar(n: Noticia, abre: boolean): ReactNode }) {
  const mitad = Math.ceil(notas.length / 2);
  const columnas = [notas.slice(0, mitad), notas.slice(mitad)].filter((c) => c.length);
  const conFoto = columnas.length > 1 && columnas.every(([n]) => n.versiones[0].foto);
  return (
    <div className="noticias-tanda">
      {columnas.map((c, i) => <div key={i}>{c.map((n, j) => dibujar(n, conFoto && !j))}</div>)}
    </div>
  );
}

interface DePortada {
  datos: Datos;
  cual: Cual;
  /** null si no administra. */
  esconder: ((n: Noticia) => Promise<void>) | null;
  volverArriba(): void;
}
function Portada({ datos, cual, esconder, volverArriba }: DePortada) {
  const ahora = useAhora();
  /** Uno solo a la vez. */
  const [andando, setAndando] = useState<string | null>(null);

  const enVideos = cual === "videos";
  const medio = enVideos ? null : cual;
  const [primera, ...resto] = enVideos ? [] : porMedio(datos.lista, medio);
  const lista = intercalar(resto, porMedio(datos.videos, medio), TANDA);
  const de = (n: Noticia) => ({ n, ahora, sinMedio: Boolean(medio), alEsconder: esconder && (() => esconder(n)) });
  return (
    <>
      {!primera && !lista.length && <p className="vacio">Por ahora no hay {enVideos ? "videos" : medio ? "noticias de este medio" : "noticias"}.</p>}
      {primera && <Nota key={idDe(primera)} {...de(primera)} principal />}
      {enBloques(lista).map((b) => {
        const id = idDe(b[0]);
        return esVideo(b[0])
          ? <Video key={id} {...de(b[0])} enVideos={enVideos} andando={andando === id} alTocar={() => setAndando(id)} />
          : <Tanda key={id} notas={b} dibujar={(n, abre) => <Nota key={idDe(n)} {...de(n)} abre={abre} />} />;
      })}
      <div className="noticias-fin">
        {medio && <a className="enlace" href={MEDIOS[medio].sitio} target="_blank" rel="noopener">Ver más en {new URL(MEDIOS[medio].sitio).hostname.replace("www.", "")}</a>}
        <p className="nota">
          Las notas son de cada medio y <span id="a-donde-lleva">se leen en su página</span>. No mostramos policiales ni accidentes.{" "}
          ¿Sos de un medio? <Link href="/contacto">Escribinos</Link>.
        </p>
        {lista.length > TANDA && <button type="button" className="enlace" onClick={volverArriba}>Volver arriba</button>}
      </div>
    </>
  );
}

const Hueso = ({ ancho }: { ancho: string }) => <i className="hueso" style={{ width: ancho }} />;

const NotaHueso = ({ renglones, principal, abre }: { renglones: string[] } & Lugar) => (
  <div className={`noticia ${principal ? "noticia-principal" : abre ? "noticia-abre" : ""}`}>
    <h2>{renglones.map((ancho) => <Hueso key={ancho} ancho={ancho} />)}</h2>
    <i className="noticia-foto" />
    <div className="noticia-datos"><Hueso ancho="11em" /></div>
  </div>
);
/** La forma de lo que viene, con las mismas medidas. */
const Cargando = () => (
  <div role="status">
    <span className="oculto">Cargando las noticias…</span>
    <div className="noticias-cargando" aria-hidden="true">
      <NotaHueso principal renglones={["94%", "100%", "58%"]} />
      <div className="noticias-tanda">
        {[["72%", "46%", "88%"], ["60%", "34%", "80%"]].map((c) => <div key={c[0]}>{c.map((ultimo, i) => <NotaHueso key={ultimo} renglones={["100%", "92%", ultimo]} abre={!i} />)}</div>)}
      </div>
    </div>
  </div>
);

const Eleccion = ({ cual }: { cual: Cual }) => <Solapas items={SOLAPAS} actual={cual ?? "todas"} etiqueta="Qué noticias ver" />;

/** Lo que se ve hasta saber qué solapa pide la dirección. */
export const NoticiasCargando = () => <><Eleccion cual={null} /><Cargando /></>;

export function Noticias() {
  const pedida = useSearchParams().get("medio");
  const cual: Cual = pedida === "videos" ? pedida : LISTA_MEDIOS.find((m) => m === pedida) ?? null;
  const { datos, error, reintentar, esconder } = useNoticias(cual === "videos" ? null : cual);
  const [yo] = useYo();
  const cuerpo = useRef<HTMLDivElement>(null);

  // Cada solapa empieza por su primera nota. Las solapas no se mueven de donde se las tocó
  const antes = useRef(cual);
  useLayoutEffect(() => {
    if (antes.current === cual) return;
    antes.current = cual;
    const c = cuerpo.current!;
    if (c.getBoundingClientRect().top < c.previousElementSibling!.getBoundingClientRect().bottom - 1) c.scrollIntoView();
  }, [cual]);
  const volverArriba = () => {
    scrollTo({ top: 0, behavior: comoMover() });
    cuerpo.current!.previousElementSibling!.querySelector<HTMLElement>("[aria-current]")!.focus({ preventScroll: true });
  };

  return (
    <>
      <Eleccion cual={cual} />
      <div className="noticias-cuerpo" ref={cuerpo}>
        {error ? (
          <div className="noticias-error" role="alert">
            <p>{error.replace(/ Probá de nuevo\.$/, "")}</p>
            <button type="button" className="btn btn-borde" onClick={reintentar}>Probar de nuevo</button>
          </div>
        ) : datos ? <Portada key={cual} datos={datos} cual={cual} esconder={yo?.admin ? esconder : null} volverArriba={volverArriba} /> : <Cargando />}
      </div>
    </>
  );
}
