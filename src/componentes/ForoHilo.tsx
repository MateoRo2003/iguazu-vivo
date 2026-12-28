"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import { compartir, pedir, textoError, useAhora, useEstado, useYo } from "@/lib/cliente";
import { colorDe } from "@/lib/puente";
import { mostrar, paraLlamar, paraWhatsapp } from "@/lib/telefono";
import { claseDe, LARGO, refComentario, refPost, TEMAS, textoPublicacion, urlFoto, type Hilo as TipoHilo, type Publicacion, type Ref, type Yo } from "@/lib/temas";
import { plural } from "@/lib/textos";
import { Ahora } from "./Ahora";
import { CabeceraForo, Cuando, envejecer, yaVista, zonaDe } from "./Foro";
import { VerFotos } from "./Fotos";
import { Icono } from "./Icono";
import { Renglon } from "./Menu";
import { minutosDe, SENTIDOS } from "./Minutos";
import { Firma, paraEntrar, useFirma } from "./Sesion";

/** Lo que conviene saber antes de llamar. La página no verifica a nadie. */
const CUIDADOS: Record<string, ReactNode> = {
  ofrezco: <>No pagues para conseguir un trabajo ni mandes fotos de tu DNI. Si te ofrecen viajar con todo pago y no dan datos claros, llamá al <a href="tel:145">145</a> (trata de personas).</>,
  busco: "La página no verifica a quien publica. Pedí referencias.",
  oficio: "La página no verifica a quien publica. Pedí referencias y arreglá el precio antes de empezar.",
};

/** Más de un renglón vacío seguido no dice nada y ocupa pantalla. */
const sinHuecos = (t: string) => t.replace(/\r/g, "").replace(/\n[ \t]*(\n[ \t]*)+/g, "\n\n");

/** Lo que se lee de una publicación. Se ve apenas se toca, con lo que ya trajo la lista. */
function Publicado({ post, ahora, children }: { post: Publicacion; ahora: number; children?: ReactNode }) {
  const clase = claseDe(post.tema, post.clase);
  const zona = zonaDe(post.lugar);
  return (
    <>
      {clase && (post.resuelto
        ? <p className="en-que listo"><b><Icono n="listo" /> {clase.listo}</b></p>
        : <p className="en-que"><b>{clase.mensaje}</b>{zona && `, ${zona}`}</p>)}
      <h1>{post.titulo}</h1>
      {post.fotos.length > 0 && <VerFotos fotos={post.fotos.map((f, i) => ({ ...f, src: urlFoto(post.id, i) }))} de={post.titulo} />}
      <p className="cuerpo">{sinHuecos(post.texto)}</p>
      {children ?? <p className="quien"><b>{post.autor}</b>, <Cuando t={post.creado} ahora={ahora} /></p>}
    </>
  );
}

const Huesos = () => (
  <div role="status" className="huesos">
    <span className="oculto">Cargando…</span>
    {["85%", "55%"].map((width) => <i key={width} className="hueso" style={{ width, height: "1.7rem" }} />)}
    {["96%", "90%", "40%"].map((width) => <i key={width} className="hueso" style={{ width }} />)}
  </div>
);

/** Mientras llega la página: si se venía de la lista, ya se puede leer. */
export function HiloCargando() {
  const { id } = useParams<{ id: string }>();
  const ahora = useAhora();
  const post = yaVista(id);
  return (
    <div className="con-lado">
      <div className="columna hilo">
        <CabeceraForo volver="/foro" />
        <article className="post" aria-busy="true">{post ? <Publicado post={post} ahora={ahora} /> : <Huesos />}</article>
      </div>
      <Ahora />
    </div>
  );
}

/** Lo que tarda ahora, para quien pregunta por la fila. */
function PuenteAhora() {
  const estado = useEstado();
  const ahora = useAhora();
  const lados = SENTIDOS.flatMap((s) => {
    const min = estado && minutosDe(estado, s, ahora);
    return min ? [{ s, min: min.replace("+", "más de "), e: estado!.puente[s] }] : [];
  });
  return (
    <Renglon
      href="/?ver=puente"
      titulo={!lados.length ? "Cómo está el puente ahora" : (
        <>
          Ahora se tarda{" "}
          {lados.map(({ s, min, e }, i) => (
            <Fragment key={s}>
              {i > 0 && " "}
              <span className="junto">{i > 0 && "y "}<i className={`nivel ${e.cola ? colorDe(e) : ""}`} /> <b>{min} min</b> a {s === "ida" ? "Foz" : "Argentina"}{!e.confirmado && ", sin confirmar"}</span>
            </Fragment>
          ))}
        </>
      )}
    />
  );
}

const Puntos = () => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" /></svg>;

/** Quién lo escribió, con los tres puntos para borrar lo propio o denunciar lo de otros. El primer toque pregunta y el segundo lo hace. */
function Escrito({ de, que, autor, creado, ahora, yo, entrar, onBorrar, onDenunciada, extra, children }: {
  de: Ref; que: "publicación" | "respuesta"; autor: string; creado: number; ahora: number; yo: Yo | null; entrar: string;
  onBorrar(r: Ref): Promise<void>; onDenunciada(): void; extra?: ReactNode; children?: ReactNode;
}) {
  const [paso, setPaso] = useState<"elegir" | "borrar" | "denunciar" | "entrar" | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; mal: boolean } | null>(null);
  const [haciendo, setHaciendo] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const mio = yo?.mios.includes(de) ?? false;

  function abrir() {
    setAviso(null);
    setPaso(paso ? null : !yo?.entro ? "entrar" : mio ? "borrar" : yo.admin ? "elegir" : "denunciar");
  }
  function cerrar() {
    setPaso(null);
    boton.current?.focus();
  }
  /** El botón que se tocó desaparece: con el teclado se sigue desde el que lo reemplaza. */
  function seguir(p: "borrar" | "denunciar") {
    flushSync(() => setPaso(p));
    panel.current?.querySelector("button")?.focus();
  }
  // En el teléfono podría abrirse atrás del campo para responder
  useEffect(() => {
    if (paso) panel.current?.scrollIntoView({ block: "nearest" });
  }, [paso]);

  async function hacer(accion: "borrar" | "denunciar") {
    if (haciendo) return;
    setHaciendo(true);
    try {
      if (accion === "borrar") return await onBorrar(de);
      const { contada } = await pedir<{ contada: boolean }>("foro", { accion, ref: de });
      setAviso({ texto: contada ? "Gracias. La vamos a revisar." : "Ya la habías denunciado.", mal: false });
      cerrar();
      onDenunciada();
    } catch (e) {
      setAviso({ texto: textoError(e), mal: true });
      cerrar();
    } finally {
      setHaciendo(false);
    }
  }

  const alEscape = (e: React.KeyboardEvent) => e.key === "Escape" && paso && cerrar();
  const cancelar = <button type="button" className="btn btn-texto" onClick={cerrar}>Cancelar</button>;
  return (
    <>
      <p className="quien"><b>{autor}</b>{mio && " (vos)"}, <Cuando t={creado} ahora={ahora} />{extra}</p>
      {yo && <button ref={boton} type="button" className="puntos" aria-expanded={paso !== null} aria-controls={id} aria-label={`Borrar o denunciar la ${que} de ${autor}`} onClick={abrir} onKeyDown={alEscape}><Puntos /></button>}
      {children}
      <div id={id} ref={panel} className="seguro" hidden={!paso} onKeyDown={alEscape}>
        {paso === "entrar" && <><p>Para denunciar hace falta entrar con tu cuenta.</p><Link className="btn btn-borde chico" href={entrar}>Entrar</Link>{cancelar}</>}
        {paso === "elegir" && <><button type="button" className="btn btn-peligro chico" onClick={() => seguir("borrar")}>Borrar</button><button type="button" className="btn btn-borde chico" onClick={() => seguir("denunciar")}>Denunciar</button>{cancelar}</>}
        {paso === "borrar" && <><p>¿Borrar la {que}{que === "publicación" && " y sus respuestas"}? No se puede recuperar.</p><button type="button" className="btn btn-peligro chico" aria-disabled={haciendo} onClick={() => hacer("borrar")}>{haciendo ? "Borrando…" : "Sí, borrar"}</button>{cancelar}</>}
        {paso === "denunciar" && <><p>¿Denunciar la {que}? La va a revisar un moderador.</p><button type="button" className="btn btn-peligro chico" aria-disabled={haciendo} onClick={() => hacer("denunciar")}>{haciendo ? "Enviando…" : "Sí, denunciar"}</button>{cancelar}</>}
      </div>
      {aviso && <p className={aviso.mal ? "error" : "nota"} role="alert">{aviso.texto}</p>}
    </>
  );
}

/** En el iPhone el teclado tapa lo que está pegado abajo: se levanta lo que haga falta. En Android alcanza con `interactiveWidget`. */
function useTeclado(caja: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const medir = () => {
      // Con la página agrandada con los dedos también queda algo afuera, pero no es el teclado
      const tapa = v.scale > 1.01 ? 0 : Math.max(0, window.innerHeight - v.height - v.offsetTop);
      caja.current?.style.setProperty("--teclado", `${Math.round(tapa)}px`);
    };
    v.addEventListener("resize", medir);
    v.addEventListener("scroll", medir);
    return () => {
      v.removeEventListener("resize", medir);
      v.removeEventListener("scroll", medir);
    };
  }, [caja]);
}

/** El campo para responder. En el teléfono queda pegado abajo, y la firma aparece recién al escribir. */
function Responder({ post, yo, refrescar, onListo }: { post: string; yo: Yo; refrescar(): Promise<void>; onListo(id: string): Promise<void> }) {
  const caja = useRef<HTMLFormElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const [texto, setTexto] = useState("");
  const firma = useFirma(yo, refrescar);
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mandando, setMandando] = useState(false);
  useTeclado(caja);

  async function mandar(e: React.FormEvent) {
    e.preventDefault();
    if (mandando) return;
    if (!texto.trim()) return campo.current?.focus();
    setMandando(true);
    setError(null);
    try {
      if (!(await firma.firmar())) return;
      const { id } = await pedir<{ id: string }>("foro", { accion: "comentar", post, texto, anonimo: firma.anonimo });
      setTexto("");
      setAbierto(false);
      await onListo(id);
    } catch (x) {
      setError(textoError(x));
    } finally {
      setMandando(false);
    }
  }

  const quedan = LARGO.comentario - texto.length;
  return (
    <form ref={caja} className={`responder ${abierto ? "abierto" : ""}`} noValidate onSubmit={mandar}>
      {error && <p className="error" role="alert">{error}</p>}
      <label htmlFor="respuesta" className="oculto">Tu respuesta</label>
      <div className="crece" data-texto={texto}>
        <textarea
          id="respuesta" ref={campo} rows={1} placeholder="Escribí una respuesta" maxLength={LARGO.comentario} value={texto} readOnly={mandando}
          onFocus={() => setAbierto(true)} onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.ctrlKey || e.metaKey) && void mandar(e)}
        />
      </div>
      <Firma yo={yo} firma={firma} corta />
      <button className="btn btn-principal mandar-respuesta" aria-label="Responder" aria-disabled={mandando}><Icono n="enviar" /><span className="solo-ancho">{mandando ? "Enviando…" : "Responder"}</span></button>
      {quedan < 100 && <p className="nota">{quedan === 1 ? "Queda 1 letra" : `Quedan ${quedan} letras`}</p>}
    </form>
  );
}

/** `inicial`: lo que ve cualquiera, ya armado en el servidor. null si está en revisión o no está. */
export function Hilo({ id, inicial, hora }: { id: string; inicial: TipoHilo | null; hora?: number }) {
  const router = useRouter();
  const ahora = useAhora(hora);
  const [yo, refrescar] = useYo();
  const [hilo, setHilo] = useState<TipoHilo | null>(inicial);
  const [falta, setFalta] = useState<string | null>(null);
  const [nueva, setNueva] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; mal: boolean } | null>(null);
  const [marcando, setMarcando] = useState(false);
  const respuestas = useRef<HTMLHeadingElement>(null);

  const cargar = useCallback(
    () =>
      pedir<TipoHilo>(`foro/${id}`).then(
        (d) => {
          setHilo(d);
          setFalta(null);
        },
        (e) => setFalta(textoError(e)),
      ),
    [id],
  );
  useEffect(() => void cargar(), [cargar]);
  const probar = () => void Promise.all([cargar(), refrescar()]);

  // La respuesta recién mandada queda a la vista. Con el foco ahí, el teléfono cierra el teclado
  useEffect(() => {
    const e = nueva && document.getElementById(`r-${nueva}`);
    if (!e) return;
    e.focus({ preventScroll: true });
    e.scrollIntoView({ block: "center" });
  }, [nueva]);

  const entrar = paraEntrar(`/foro/${id}`);
  const retirada = falta?.startsWith("Esa publicación");
  if (!hilo || retirada)
    return (
      <div className="con-lado">
        <div className="columna hilo">
          <CabeceraForo volver="/foro" titulo={falta && <h1>Foro</h1>} />
          {!falta ? <article className="post"><Huesos /></article> : (
            <div className="fallo">
              <p role="alert">{falta}</p>
              {retirada ? <Link className="btn btn-borde" href="/foro">Ver el foro</Link> : <button className="btn btn-borde" onClick={probar}>Probar de nuevo</button>}
            </div>
          )}
        </div>
        <Ahora />
      </div>
    );

  const { post, comentarios, telefono } = hilo;
  const ref = refPost(post.id);
  const clase = claseDe(post.tema, post.clase);
  const enRevision = yo?.enRevision.includes(ref);
  // Lo que más ayuda a que algo aparezca es que se comparta
  const aCompartir = clase && !post.resuelto && !post.contacto && !enRevision;
  const puedeMarcar = clase && (yo?.admin || yo?.mios.includes(ref));
  const mandarla = () => void compartir(textoPublicacion(post), `/foro/${post.id}`);

  async function borrar(r: Ref) {
    await pedir("foro", { accion: "borrar", ref: r });
    if (r === ref) {
      envejecer(id);
      return router.replace("/foro");
    }
    envejecer();
    await Promise.all([cargar(), refrescar()]);
    respuestas.current?.focus();
  }

  async function resolver() {
    if (marcando) return;
    setMarcando(true);
    try {
      await pedir("foro", { accion: "resolver", post: id, resuelto: !post.resuelto });
      envejecer();
      await cargar();
      setAviso({ texto: post.resuelto ? "Listo, vuelve a figurar como antes." : "Listo, ya queda marcada.", mal: false });
    } catch (e) {
      setAviso({ texto: textoError(e), mal: true });
    } finally {
      setMarcando(false);
    }
  }

  const escrito = { ahora, yo, entrar, onBorrar: borrar, onDenunciada: cargar };
  return (
    <div className="con-lado">
      <div className="columna hilo">
        <CabeceraForo volver="/foro">
          {/* Lo que está en revisión no lo podría abrir nadie más */}
          {!aCompartir && !enRevision && <button type="button" className="compartir al-final" aria-label="Compartir" onClick={mandarla}><Icono n="compartir" /><span className="solo-ancho">Compartir</span></button>}
        </CabeceraForo>

        <article className="post">
          {enRevision && <p className="caja"><b>En revisión.</b> Por ahora la ves solo vos: un moderador la mira antes de que salga. Mientras tanto la encontrás en <Link href="/mas/cuenta">tu cuenta</Link>.</p>}
          <Publicado post={post} ahora={ahora}>
            <div className="escrito">
              <Escrito {...escrito} de={ref} que="publicación" autor={post.autor} creado={post.creado} extra={<>, en <Link href={`/foro?tema=${post.tema}`}>{TEMAS[post.tema].nombre}</Link></>} />
            </div>
          </Publicado>

          {(post.lugar || post.tema === "puente") && (
            <ul className="renglones ficha">
              {post.lugar && <Renglon icono="lugar" titulo={<>{post.lugar.nombre}<span className="oculto">. Ver en el mapa</span></>} href={`/?${new URLSearchParams({ ver: "lugar", en: `${post.lugar.lat},${post.lugar.lng}` })}`} />}
              {post.tema === "puente" && <PuenteAhora />}
            </ul>
          )}

          {post.clase && !post.resuelto && CUIDADOS[post.clase] && <p className="caja">{CUIDADOS[post.clase]}</p>}
          {telefono && (
            <div className="botones">
              <a className="btn btn-principal" href={paraWhatsapp(telefono)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <a className="btn btn-borde" href={paraLlamar(telefono)}><Icono n="telefono" /> {mostrar(telefono)}</a>
            </div>
          )}
          {post.contacto && yo && !yo.entro && (
            <div className="hacer">
              <Link className="btn btn-principal" href={entrar}>Entrar para ver el teléfono</Link>
              <p className="nota">El número lo ven solo los que entraron con su cuenta.</p>
            </div>
          )}
          {(aCompartir || puedeMarcar) && (
            <div className="hacer">
              {aCompartir && <button type="button" className="btn btn-principal" onClick={mandarla}><Icono n="compartir" /> Compartir por WhatsApp</button>}
              {puedeMarcar && <button type="button" className="btn btn-borde" aria-disabled={marcando} onClick={resolver}>{post.resuelto ? "Todavía no: volver a publicarla" : <><Icono n="listo" /> {clase.listo}</>}</button>}
              {puedeMarcar && <p className={aviso?.mal ? "error" : "nota"} role="status">{aviso?.texto ?? (post.resuelto ? "" : `Al tocarlo ${post.lugar ? "sale del mapa y " : ""}queda en el foro como “${clase.listo}”.`)}</p>}
            </div>
          )}
        </article>

        <section className="respuestas">
          <h2 ref={respuestas} tabIndex={-1}>{comentarios.length ? plural(comentarios.length, "respuesta") : "Todavía nadie respondió"}</h2>
          {comentarios.length > 0 && (
            <ul>
              {comentarios.map((c) => (
                <li key={c.id} id={`r-${c.id}`} tabIndex={-1} className={c.id === nueva ? "escrito nueva" : "escrito"}>
                  <Escrito {...escrito} de={refComentario(post.id, c.id)} que="respuesta" autor={c.autor} creado={c.creado}>
                    <p className="cuerpo">{sinHuecos(c.texto)}</p>
                    {yo?.enRevision.includes(refComentario(post.id, c.id)) && <p className="en-revision">En revisión: por ahora la ves solo vos.</p>}
                  </Escrito>
                </li>
              ))}
            </ul>
          )}
          {falta && <p className="nota">No pudimos traer lo último. <button type="button" className="enlace" onClick={probar}>Probar de nuevo</button></p>}
        </section>

        {yo?.entro && !yo.bloqueado && (
          <Responder
            post={id} yo={yo} refrescar={refrescar}
            onListo={async (r) => {
              envejecer();
              await Promise.all([cargar(), refrescar()]);
              setNueva(r);
            }}
          />
        )}
        {yo && !yo.entro && (
          <div className="responder afuera">
            <p>Para responder hay que entrar con Google. Los demás no ven tu nombre ni tu correo.</p>
            <Link className="btn btn-principal" href={entrar}>Entrar</Link>
          </div>
        )}
        {yo?.bloqueado && <div className="responder afuera"><p>Tu cuenta está bloqueada en el foro. Si creés que es un error, escribinos desde <Link href="/contacto">Contacto</Link>.</p></div>}
      </div>
      <Ahora />
    </div>
  );
}
