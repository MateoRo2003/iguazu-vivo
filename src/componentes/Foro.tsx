"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Punto } from "@/lib/geo";
import { compartir, pedir, textoError, useYo } from "@/lib/cliente";
import type { Resultado } from "@/lib/buscar";
import { claseDe, clasesDe, datosTema, LARGO, LISTA_TEMAS, refComentario, refPost, TEMAS, textoPublicacion, urlFoto, type Hilo as TipoHilo, type Publicacion, type Ref, type Tema, type Yo } from "@/lib/temas";
import { mostrar, paraLlamar, paraWhatsapp } from "@/lib/telefono";
import { duracion, mayuscula, plural } from "@/lib/textos";
import { Buscador } from "./Buscador";
import { ElegirFotos } from "./Fotos";
import { Icono } from "./Icono";
import { Firma, PedirEntrar } from "./Sesion";

const comoTema = (t: string | null): Tema | null => LISTA_TEMAS.find((x) => x === t) ?? null;

function Pie({ autor, creado, ahora, children }: { autor: string; creado: number; ahora: number; children?: React.ReactNode }) {
  return <p className="pie"><b>{autor}</b> · hace {duracion(ahora - creado)}{children}</p>;
}

/** "Mascotas · Perdida", y si ya apareció. */
function Etiquetas({ post }: { post: Publicacion }) {
  const clase = claseDe(post.tema, post.clase);
  return (
    <small className="etiquetas">
      <span><Icono n={TEMAS[post.tema].icono} /> {TEMAS[post.tema].nombre}</span>
      {clase && (post.resuelto ? <b className="etiqueta listo"><Icono n="listo" /> {clase.listo}</b> : <b className="etiqueta">{clase.nombre}</b>)}
    </small>
  );
}

function Reglas() {
  return (
    <details className="caja">
      <summary>Reglas del foro</summary>
      <ol>
        <li>No se nombra ni se acusa a personas particulares.</li>
        <li>Nada de datos de otros: DNI, patentes, direcciones ni teléfonos.</li>
        <li>Nada de ventas ni spam. Ofrecer trabajo o un oficio sí, en su tema.</li>
        <li>Nadie puede pedir plata para darte un trabajo. Si pasa, denuncialo.</li>
        <li>En las fotos, nada de caras de otros, chicos, heridos, DNI ni patentes.</li>
        <li>Lo que denuncian 3 personas se oculta hasta revisarlo.</li>
      </ol>
    </details>
  );
}

// ===== Lista =====

type Pagina = { posts: Publicacion[]; sigue: number | null };

export function ListaForo() {
  const q = useSearchParams();
  const tema = comoTema(q.get("tema"));
  const clase = tema && claseDe(tema, q.get("clase")) ? q.get("clase") : null;
  // Al cambiar de tema se arranca de cero
  return <DeTema key={`${tema}|${clase}`} tema={tema} clase={clase} />;
}

function DeTema({ tema, clase }: { tema: Tema | null; clase: string | null }) {
  const clases = tema && clasesDe(tema);
  const elegido = new URLSearchParams({ ...(tema && { tema }), ...(clase && { clase }) });
  const [posts, setPosts] = useState<Publicacion[] | null>(null);
  const [sigue, setSigue] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ahora] = useState(() => Date.now());

  const cargar = useCallback(
    (desde: number) =>
      pedir<Pagina>(`foro?${new URLSearchParams({ ...(tema && { tema }), ...(clase && { clase }), desde: String(desde) })}`).then(
        (d) => {
          setPosts((v) => [...(desde ? (v ?? []) : []), ...d.posts]);
          setSigue(d.sigue);
          setError(null);
        },
        (e) => setError(textoError(e)),
      ),
    [tema, clase],
  );
  useEffect(() => void cargar(0), [cargar]);

  return (
    <div className="columna">
      <div className="titular">
        <h1>Foro</h1>
        <Link className="btn btn-principal" href={`/foro/nuevo${elegido.size ? `?${elegido}` : ""}`}>Escribir</Link>
      </div>
      <nav className="chips" aria-label="Temas">
        <Link className="chip" href="/foro" replace aria-current={!tema ? "page" : undefined}>Todo</Link>
        {LISTA_TEMAS.map((t) => (
          <Link key={t} className="chip" href={`/foro?tema=${t}`} replace aria-current={tema === t ? "page" : undefined}>
            <Icono n={TEMAS[t].icono} /> {TEMAS[t].nombre}
          </Link>
        ))}
      </nav>
      {clases && (
        <nav className="chips" aria-label={`Categorías de ${TEMAS[tema].nombre}`}>
          <Link className="chip" href={`/foro?tema=${tema}`} replace aria-current={!clase ? "page" : undefined}>Todas</Link>
          {Object.entries(clases).map(([c, { varios }]) => (
            <Link key={c} className="chip" href={`/foro?tema=${tema}&clase=${c}`} replace aria-current={clase === c ? "page" : undefined}>{varios}</Link>
          ))}
        </nav>
      )}
      <p className="nota">{tema ? TEMAS[tema].ayuda : "Preguntas y avisos entre vecinos."} Para leer no hace falta cuenta; para escribir sí, y podés aparecer como anónimo.</p>
      {error && <p className="error" role="alert">{error} <button className="enlace" onClick={() => cargar(0)}>Reintentar</button></p>}
      {!posts ? (
        !error && <p className="nota">Cargando…</p>
      ) : posts.length ? (
        <ul className="posts">
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`/foro/${p.id}`} className={p.fotos.length ? "con-foto" : undefined}>
                {/* eslint-disable-next-line @next/next/no-img-element -- la foto ya viene achicada */}
                {p.fotos.length > 0 && <img src={urlFoto(p.id, "mini")} alt="" width={96} height={96} loading="lazy" />}
                <Etiquetas post={p} />
                {p.lugar && <small><Icono n="lugar" /> {p.lugar.nombre}</small>}
                <strong>{p.titulo}</strong>
                <span className="recorte">{p.texto}</span>
                <Pie autor={p.autor} creado={p.creado} ahora={ahora}> · {p.comentarios ? plural(p.comentarios, "respuesta") : "sin respuestas"}</Pie>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="vacio">{clases ? "No hay nada publicado acá." : <>Todavía no escribió nadie{tema && " en este tema"}. Empezá vos con una pregunta.</>}</p>
      )}
      {sigue !== null && <button className="btn btn-borde" onClick={() => cargar(sigue)}>Ver más</button>}
      <Reglas />
    </div>
  );
}

// ===== Escribir =====

/** La calle que viene elegida desde el mapa (?en=lat,lng). El nombre definitivo lo pone el servidor. */
function useLugar(en: string | null) {
  const [lugar, setLugar] = useState<{ en: Punto | { barrio: string }; nombre: string } | null>(null);
  useEffect(() => {
    const [lat, lng] = (en ?? "").split(",").map(Number);
    if (!en || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const punto = { lat, lng };
    void Promise.all([import("@/lib/calles"), import("@/lib/barrios")]).then(([c, b]) => {
      if (!c.enIguazu(punto)) return;
      const cuadra = c.cuadraDe(punto);
      const barrio = b.barrioDe(punto);
      setLugar({ en: punto, nombre: mayuscula((cuadra && c.nombreCuadra(cuadra)) ?? (barrio ? b.conBarrio(barrio) : "Un lugar del mapa")) });
    }, () => {});
  }, [en]);
  return [lugar, setLugar] as const;
}

const SOLO_LUGARES: Resultado["tipo"][] = ["calle", "esquina", "barrio"];

/** Ayudas para escribir, según lo que se eligió. */
const GUIAS: Record<string, { titulo: string; texto: string; nota?: string }> = {
  ofrezco: { titulo: "Ej.: Busco ayudante de cocina", texto: "Qué hay que hacer, días y horarios, y cuánto se paga.", nota: "Decí para quién es el trabajo y si es fijo o por el día." },
  busco: { titulo: "Ej.: Busco trabajo de limpieza", texto: "Qué sabés hacer, tu experiencia y en qué horarios podés.", nota: "No pongas tu dirección ni tu DNI." },
  oficio: { titulo: "Ej.: Electricista matriculado", texto: "Qué trabajos hacés, en qué zonas y en qué horarios.", nota: "Podés sumar fotos de trabajos tuyos." },
  perdida: { titulo: "Ej.: Perrita marrón con collar rojo", texto: "Cómo es, si responde a un nombre, y cuándo y dónde la vieron por última vez." },
  encontrada: { titulo: "Ej.: Encontré un gato gris", texto: "Cómo es y dónde está ahora. Guardate una seña sin contar, para saber quién es el dueño." },
  perdido: { titulo: "Ej.: Perdí un llavero con tres llaves", texto: "Qué es, y cuándo y dónde lo perdiste.", nota: "Si es un documento, no pongas el número." },
  encontrado: { titulo: "Ej.: Encontré una billetera", texto: "Qué es y dónde lo encontraste. Guardate un detalle sin contar, para saber quién es el dueño.", nota: "Si es un documento, alcanza con el nombre de pila. No pongas el número ni una foto donde se lea." },
};

/** Lo que conviene saber antes de llamar. La página no verifica a nadie. */
const CUIDADOS: Record<string, React.ReactNode> = {
  ofrezco: <>No pagues para conseguir un trabajo ni mandes fotos de tu DNI. Si te ofrecen viajar con todo pago y no dan datos claros, llamá al <a href="tel:145">145</a> (trata de personas).</>,
  busco: "La página no verifica a quien publica. Pedí referencias.",
  oficio: "La página no verifica a quien publica. Pedí referencias y arreglá el precio antes de empezar.",
};

export function Nuevo() {
  const router = useRouter();
  const [yo, refrescar] = useYo();
  const q = useSearchParams();
  const [tema, setTema] = useState<Tema | null>(comoTema(q.get("tema")));
  const [clase, setClase] = useState<string | null>(q.get("clase"));
  const [fotos, setFotos] = useState<string[]>([]);
  const [lugar, setLugar] = useLugar(q.get("en"));
  const clases = tema && clasesDe(tema);
  const claseElegida = tema && claseDe(tema, clase) ? clase : null;
  const guia = claseElegida ? GUIAS[claseElegida] : null;
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [telefono, setTelefono] = useState("");
  const [anonimo, setAnonimo] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mandando, setMandando] = useState(false);

  async function publicar(e: React.FormEvent) {
    e.preventDefault();
    if (!tema) return setError("Elegí un tema.");
    if (clases && !claseElegida) return setError(`Falta elegir en “${datosTema(tema).pregunta}”.`);
    setMandando(true);
    try {
      const d = await pedir<{ id: string }>("foro", {
        accion: "publicar", tema, titulo, texto, anonimo,
        ...(claseElegida && { clase: claseElegida }),
        ...(lugar && { en: lugar.en }),
        ...(datosTema(tema).telefono && telefono.trim() && { telefono }),
        ...(fotos.length && { fotos: fotos.map((f) => f.slice(f.indexOf(",") + 1)) }),
      });
      router.replace(`/foro/${d.id}`);
    } catch (x) {
      setError(textoError(x));
      setMandando(false);
    }
  }

  return (
    <div className="columna">
      <Link href="/foro" className="volver"><Icono n="izquierda" /> Foro</Link>
      <h1>Escribir en el foro</h1>
      {!yo ? (
        <p className="nota">Cargando…</p>
      ) : !yo.entro ? (
        <PedirEntrar volver={`/foro/nuevo${q.size ? `?${q}` : ""}`} para="escribir" />
      ) : (
        <form className="formulario" onSubmit={publicar}>
          <fieldset>
            <legend>Tema</legend>
            <div className="tipos">
              {LISTA_TEMAS.map((t) => (
                <label key={t} className="tipo">
                  <input type="radio" name="tema" className="oculto" checked={tema === t} onChange={() => setTema(t)} />
                  <Icono n={TEMAS[t].icono} /> {TEMAS[t].nombre}
                </label>
              ))}
            </div>
          </fieldset>
          {clases && (
            <fieldset>
              <legend>{datosTema(tema).pregunta}</legend>
              <div className="tipos">
                {Object.entries(clases).map(([c, { nombre }]) => (
                  <label key={c} className="tipo">
                    <input type="radio" name="clase" className="oculto" checked={claseElegida === c} onChange={() => setClase(c)} />
                    {nombre}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset>
            <legend>{(tema && datosTema(tema).donde) ?? "¿Es sobre un lugar? (si querés)"}</legend>
            {lugar ? (
              <div className="sobre">
                <Icono n="lugar" />
                <p><strong>{lugar.nombre}</strong><small>{"barrio" in lugar.en ? "Se ve en el mapa, en el medio del barrio." : "Los demás ven la cuadra en el mapa, no el punto exacto."}</small></p>
                <button type="button" className="cerrar" aria-label="Quitar el lugar" onClick={() => setLugar(null)}><Icono n="cerrar" /></button>
              </div>
            ) : (
              <Buscador
                etiqueta="Buscar calle, esquina o barrio" solo={SOLO_LUGARES}
                onElegir={(r) => {
                  // De una calle entera hace falta saber qué parte: se pasa a sus esquinas
                  if (r.tipo === "calle") return `${r.nombre} y `;
                  if (r.tipo === "esquina") setLugar({ en: r.punto, nombre: r.nombre });
                  if (r.tipo === "barrio") setLugar({ en: { barrio: r.id }, nombre: r.nombre });
                }}
              />
            )}
          </fieldset>
          <ElegirFotos fotos={fotos} onCambio={setFotos} />
          <div className="campo">
            <label htmlFor="titulo">Título</label>
            <input id="titulo" required minLength={5} maxLength={LARGO.titulo} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder={guia ? guia.titulo : lugar ? "¿Alguien sabe qué pasa en esta calle?" : "¿Alguien sabe dónde…?"} />
          </div>
          <div className="campo">
            <label htmlFor="texto">Contá un poco más</label>
            <textarea id="texto" required rows={6} maxLength={LARGO.texto} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={guia?.texto} />
            {clases && <p className="nota">{guia?.nota} {tema === "trabajo" ? "El teléfono va abajo, no en el texto." : "Te van a responder acá mismo. Si ponés un teléfono, un moderador lo mira antes de que salga."}</p>}
          </div>
          {tema && datosTema(tema).telefono && (
            <div className="campo">
              <label htmlFor="telefono">Tu teléfono o WhatsApp (si querés)</label>
              <input id="telefono" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Ej.: 3757 123456" />
              <p className="nota">Poné solo el tuyo. Lo ven los que entraron con su cuenta, y a los 60 días se borra solo.</p>
            </div>
          )}
          <Firma yo={yo} anonimo={anonimo} onCambio={setAnonimo} onApodo={refrescar} />
          <Reglas />
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn btn-principal" disabled={mandando || yo.bloqueado || (!anonimo && !yo.apodo)}>{mandando ? "Publicando…" : "Publicar"}</button>
          {yo.bloqueado && <p className="error">Tu cuenta está bloqueada en el foro.</p>}
        </form>
      )}
    </div>
  );
}

// ===== Una publicación con sus respuestas =====

function Acciones({ de, yo, onBorrar, onDenunciar }: { de: Ref; yo: Yo | null; onBorrar(r: Ref): void; onDenunciar(r: Ref): void }) {
  const [seguro, setSeguro] = useState<"borrar" | "denunciar" | null>(null);
  if (!yo?.entro) return null;
  const mio = yo.mios.includes(de);
  if (seguro)
    return (
      <span className="acciones">
        {seguro === "borrar" ? "¿Borrarlo? No se puede recuperar." : "¿Denunciarlo? Lo va a revisar un moderador."}
        <button className="enlace" onClick={() => { setSeguro(null); (seguro === "borrar" ? onBorrar : onDenunciar)(de); }}>Sí, {seguro}</button>
        <button className="enlace" onClick={() => setSeguro(null)}>No</button>
      </span>
    );
  return (
    <span className="acciones">
      {yo.enRevision.includes(de) && <em className="etiqueta">En revisión: todavía lo ves solo vos</em>}
      {(mio || yo.admin) && <button className="enlace" onClick={() => setSeguro("borrar")}>Borrar</button>}
      {!mio && <button className="enlace" onClick={() => setSeguro("denunciar")}>Denunciar</button>}
    </span>
  );
}

export function Hilo({ id }: { id: string }) {
  const router = useRouter();
  const [yo, refrescar] = useYo();
  const [hilo, setHilo] = useState<TipoHilo | null>(null);
  const [falta, setFalta] = useState<string | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [texto, setTexto] = useState("");
  const [anonimo, setAnonimo] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [mandando, setMandando] = useState(false);

  const cargar = useCallback(
    () =>
      pedir<TipoHilo>(`foro/${id}`).then(
        (d) => {
          setHilo(d);
          setAhora(Date.now());
        },
        (e) => setFalta(textoError(e)),
      ),
    [id],
  );
  useEffect(() => void cargar(), [cargar]);

  /** Hace algo, refresca y muestra el resultado. */
  async function hacer<T>(cuerpo: object, listo: (d: T) => string | null) {
    setMandando(true);
    try {
      setAviso(listo(await pedir<T>("foro", cuerpo)));
      await Promise.all([cargar(), refrescar()]);
    } catch (e) {
      setAviso(textoError(e));
    } finally {
      setMandando(false);
    }
  }

  const borrar = (ref: Ref) =>
    ref.startsWith("p:")
      ? void pedir("foro", { accion: "borrar", ref }).then(() => router.replace("/foro"), (e) => setAviso(textoError(e)))
      : void hacer({ accion: "borrar", ref }, () => "Listo, lo borramos.");
  const denunciar = (ref: Ref) =>
    void hacer<{ contada: boolean }>({ accion: "denunciar", ref }, (d) => (d.contada ? "Gracias. Lo vamos a revisar." : "Ya lo habías denunciado."));

  function responder(e: React.FormEvent) {
    e.preventDefault();
    void hacer<{ enRevision: boolean }>({ accion: "comentar", post: id, texto, anonimo }, (d) => {
      setTexto("");
      return d.enRevision ? "Lo va a mirar un moderador antes de que lo vean los demás." : null;
    });
  }

  if (falta && !hilo) return <div className="columna"><Link href="/foro" className="volver"><Icono n="izquierda" /> Foro</Link><p className="error">{falta}</p></div>;
  if (!hilo) return <div className="columna"><p className="nota">Cargando…</p></div>;
  const { post, comentarios, telefono } = hilo;
  const clase = claseDe(post.tema, post.clase);

  return (
    <div className="columna">
      <Link href="/foro" className="volver"><Icono n="izquierda" /> Foro</Link>
      <article className="post">
        <Etiquetas post={post} />
        {post.lugar && <Link className="lugar-post" href={`/?${new URLSearchParams({ ver: "lugar", en: `${post.lugar.lat},${post.lugar.lng}` })}`}><Icono n="lugar" /> {post.lugar.nombre}. Ver en el mapa</Link>}
        <h1>{post.titulo}</h1>
        <p className="cuerpo">{post.texto}</p>
        {post.fotos.length > 0 && (
          <div className="fotos">
            {post.fotos.map((f, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- la foto ya viene achicada
              <img key={i} src={urlFoto(post.id, i)} width={f.ancho} height={f.alto} alt={`Foto ${i + 1} de ${post.fotos.length}: ${post.titulo}`} />
            ))}
          </div>
        )}
        <Pie autor={post.autor} creado={post.creado} ahora={ahora} />
        {post.clase && !post.resuelto && CUIDADOS[post.clase] && <p className="caja">{CUIDADOS[post.clase]}</p>}
        {telefono && (
          <div className="botones">
            <a className="btn btn-principal btn-icono" href={paraWhatsapp(telefono)} target="_blank" rel="noopener noreferrer"><Icono n="mensaje" /> Escribir por WhatsApp</a>
            <a className="btn btn-borde btn-icono" href={paraLlamar(telefono)}><Icono n="telefono" /> {mostrar(telefono)}</a>
          </div>
        )}
        {post.contacto && yo && !yo.entro && <p className="nota">Dejó un teléfono. Para verlo, entrá con tu cuenta acá abajo.</p>}
        {/* Lo que está en revisión no lo podría abrir nadie más */}
        {!yo?.enRevision.includes(refPost(post.id)) && (
          <button className={`btn btn-icono ${clase && !post.resuelto && !post.contacto ? "btn-principal" : "btn-borde"}`} onClick={() => compartir(textoPublicacion(post), `/foro/${post.id}`)}>
            <Icono n="compartir" /> {post.contacto ? "Compartir" : "Compartir por WhatsApp"}
          </button>
        )}
        {clase && (yo?.admin || yo?.mios.includes(refPost(post.id))) && (
          <button
            className="btn btn-borde btn-icono" disabled={mandando}
            onClick={() => hacer({ accion: "resolver", post: id, resuelto: !post.resuelto }, () => (post.resuelto ? "Listo, vuelve a figurar como antes." : "¡Qué bueno! Ya queda marcado."))}
          >
            {post.resuelto ? "Todavía no: volver a publicarlo" : <><Icono n="listo" /> {clase.listo}</>}
          </button>
        )}
        <Acciones de={refPost(post.id)} yo={yo} onBorrar={borrar} onDenunciar={denunciar} />
      </article>

      <h2>{comentarios.length ? plural(comentarios.length, "respuesta") : "Sin respuestas todavía"}</h2>
      <ul className="comentarios">
        {comentarios.map((c) => (
          <li key={c.id}>
            <p className="cuerpo">{c.texto}</p>
            <Pie autor={c.autor} creado={c.creado} ahora={ahora} />
            <Acciones de={refComentario(post.id, c.id)} yo={yo} onBorrar={borrar} onDenunciar={denunciar} />
          </li>
        ))}
      </ul>
      <div role="status">{aviso && <p className="caja">{aviso}</p>}</div>

      {yo && !yo.entro && <PedirEntrar volver={`/foro/${id}`} para={post.contacto ? "ver el teléfono, responder o denunciar" : "responder o denunciar"} />}
      {yo?.entro && !yo.bloqueado && (
        <form className="formulario" onSubmit={responder}>
          <div className="campo">
            <label htmlFor="respuesta">Tu respuesta</label>
            <textarea id="respuesta" required rows={3} maxLength={LARGO.comentario} value={texto} onChange={(e) => setTexto(e.target.value)} />
          </div>
          <Firma yo={yo} anonimo={anonimo} onCambio={setAnonimo} onApodo={refrescar} />
          <button className="btn btn-principal" disabled={mandando || !texto.trim() || (!anonimo && !yo.apodo)}>Responder</button>
        </form>
      )}
    </div>
  );
}
