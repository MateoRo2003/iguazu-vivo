"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { enMapa, TEMAS_BUZON, type EnBuzon } from "@/lib/buzon";
import { pedir, textoError, useAhora, useYo } from "@/lib/cliente";
import { mostrar, normalizar, paraLlamar } from "@/lib/telefono";
import { urlFoto, type EnCola } from "@/lib/temas";
import { antiguedad, mayuscula, plural } from "@/lib/textos";
import { MEDIOS, type Escondida } from "@/lib/titulares";
import { turnosDesde, type Meses } from "@/lib/turnos";
import { CargarTurnos } from "./CargarTurnos";
import { Icono } from "./Icono";
import { RenglonesCargando } from "./Menu";
import { paraEntrar } from "./Sesion";
import { Solapas } from "./Solapas";

interface Bloqueada {
  id: string;
  autor: string;
  cuando: number;
}
interface Datos {
  cola: EnCola[];
  buzon: EnBuzon[];
  escondidas: Escondida[];
  turnos: Meses;
  bloqueados: Bloqueada[];
}

const VISTAS = { foro: "Foro", buzon: "Sugerencias", turnos: "Farmacias", noticias: "Noticias", cuentas: "Cuentas" };
type Vista = keyof typeof VISTAS;
const LISTA_VISTAS = Object.keys(VISTAS) as Vista[];

/** Cuántas cosas esperan en cada una. En Farmacias, si falta cargar algún día de esta semana. */
const porHacer = (d: Datos, ahora: number): Partial<Record<Vista, number>> => ({
  foro: d.cola.length,
  buzon: d.buzon.length,
  turnos: turnosDesde(d.turnos, ahora, 7).length < 7 ? 1 : 0,
});

// ===== Algo para resolver =====

interface Accion {
  cuerpo: object;
  texto: string;
  /** Lo que no se puede deshacer se pregunta antes. */
  pregunta?: { texto: string; si: string };
  /** Lo que queda escrito en su lugar. */
  listo: string;
}
interface Caso {
  clave: string;
  /** De menor a mayor: arriba va lo que espera hace más. */
  orden: number;
  titulo: string;
  /** Debajo del título: qué es y desde cuándo está. */
  que(hace: (t: number) => string): ReactNode;
  cuerpo?: ReactNode;
  acciones: Accion[];
}

function deForo(x: EnCola): Caso {
  const [tipo, post] = x.ref.split(":");
  const que = tipo === "p" ? "publicación" : "respuesta";
  const cual = x.titulo ? `“${x.titulo}”` : `la respuesta de ${x.autor}`;
  const oculta = x.motivo === "oculto";
  const borrado = `${tipo === "p" ? "Se borra la publicación con sus respuestas" : "Se borra la respuesta"} y no se puede recuperar.`;
  return {
    clave: x.ref, orden: x.creado,
    titulo: x.titulo ?? `Respuesta de ${x.autor}`,
    que: (hace) => <>{oculta ? <b>Oculta por {plural(x.denuncias, "denuncia")}</b> : `${mayuscula(que)} nueva`}, escrita {hace(x.creado)}</>,
    cuerpo: (
      <>
        <p className="cuerpo">{x.texto}</p>
        {x.fotos > 0 && (
          <div className="caso-fotos">
            {Array.from({ length: x.fotos }, (_, i) => (
              <a key={i} href={urlFoto(post, i)} target="_blank" rel="noopener">
                {/* eslint-disable-next-line @next/next/no-img-element -- la foto ya viene achicada */}
                <img src={urlFoto(post, i)} alt={`Foto ${i + 1} de ${x.fotos}. Verla entera`} />
              </a>
            ))}
          </div>
        )}
        {(x.lugar || x.telefono) && <p className="nota">{x.lugar}{x.lugar && x.telefono && <br />}{x.telefono && `Teléfono: ${mostrar(x.telefono)}`}</p>}
        <p className="nota">Firma: <b>{x.autor}</b>. <Link href={`/foro/${post}`}>{tipo === "p" ? "Verla en el foro" : "Ver toda la conversación"}</Link></p>
      </>
    ),
    acciones: [
      oculta ? { cuerpo: { accion: "aprobar", ref: x.ref }, texto: "Volver a mostrar", listo: `Se vuelve a ver ${cual}.` }
        : { cuerpo: { accion: "aprobar", ref: x.ref }, texto: "Publicar", listo: `Se publicó ${cual}.` },
      { cuerpo: { accion: "borrar", ref: x.ref }, texto: "Borrar", pregunta: { texto: borrado, si: "Sí, borrar" }, listo: `Se borró ${cual}.` },
      { cuerpo: { accion: "bloquear", ref: x.ref }, texto: "Borrar y bloquear", pregunta: { texto: `${borrado} Quien la escribió no va a poder escribir más en el foro.`, si: "Sí, borrar y bloquear" }, listo: `Se borró ${cual} y la cuenta quedó bloqueada.` },
    ],
  };
}

const CORREO = /^[^\s@?&,;]+@[^\s@?&,;]+\.[^\s@?&,;]+$/;
/** Dejan un correo, un teléfono o cualquier otra cosa. */
function Contacto({ dato }: { dato: string }) {
  const tel = normalizar(dato);
  const href = CORREO.test(dato) ? `mailto:${dato}` : tel && paraLlamar(tel);
  return <p className="nota">Para responderle: {href ? <a href={href}>{dato}</a> : <b>{dato}</b>}</p>;
}

const deBuzon = (s: EnBuzon): Caso => ({
  clave: s.id, orden: s.creado,
  titulo: s.donde ?? TEMAS_BUZON[s.tema].nombre,
  que: (hace) => (s.donde ? `${TEMAS_BUZON[s.tema].nombre}, ${hace(s.creado)}` : mayuscula(hace(s.creado))),
  cuerpo: (
    <>
      <p className="cuerpo">{s.texto}</p>
      {s.contacto && <Contacto dato={s.contacto} />}
      {s.mapa && <p className="nota"><Link href={enMapa(s.mapa)}>Ver en el mapa</Link></p>}
    </>
  ),
  acciones: [{ cuerpo: { accion: "leida", id: s.id }, texto: "Ya está resuelta", pregunta: { texto: "Se borra de la lista y no se puede recuperar.", si: "Sí, borrar" }, listo: `Resuelta: ${s.donde ?? TEMAS_BUZON[s.tema].nombre}.` }],
});

const deNoticia = (e: Escondida): Caso => ({
  clave: e.id, orden: -e.cuando, titulo: e.titulo,
  que: (hace) => `${MEDIOS[e.medio].nombre}, escondida ${hace(e.cuando)}`,
  acciones: [{ cuerpo: { accion: "mostrar", id: e.id }, texto: "Volver a mostrar", listo: `Se vuelve a ver “${e.titulo}”.` }],
});
const deCuenta = (b: Bloqueada): Caso => ({
  clave: b.id, orden: -b.cuando, titulo: b.autor,
  que: (hace) => `Bloqueada ${hace(b.cuando)}`,
  acciones: [{ cuerpo: { accion: "desbloquear", id: b.id }, texto: "Desbloquear", listo: `${b.autor} ya puede escribir de nuevo.` }],
});

/** Al desaparecer el botón que se tocó, el teclado y el lector de pantalla siguen desde acá. */
const enfocar = (e: HTMLElement | null) => e?.focus({ preventScroll: true });

function UnCaso({ caso, ahora, onHacer }: { caso: Caso; ahora: number; onHacer(a: Accion): Promise<string | null> }) {
  const [pregunta, setPregunta] = useState<Accion | null>(null);
  /** La última que se preguntó: si se cancela, el foco vuelve a su botón. */
  const [ultima, setUltima] = useState<string | null>(null);
  const [haciendo, setHaciendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abierta = useRef(0);

  function tocar(a: Accion, cuando: number) {
    if (!a.pregunta) return void seguir(a);
    abierta.current = cuando;
    setPregunta(a);
    setUltima(a.texto);
  }
  async function seguir(a: Accion) {
    setHaciendo(true);
    setError(await onHacer(a));
    setHaciendo(false);
  }
  const cerrar = () => { setPregunta(null); setError(null); };

  return (
    <article className={caso.cuerpo ? "caso" : "caso breve"}>
      <div className="caso-texto">
        <h2>{caso.titulo}</h2>
        <p className="caso-que">{caso.que((t) => `hace ${antiguedad(ahora - t)}`)}</p>
        {caso.cuerpo}
      </div>
      <div className="decidir">
        {pregunta?.pregunta ? (
          <div className="seguro" role="group" aria-label={pregunta.texto} onKeyDown={(e) => e.key === "Escape" && cerrar()}>
            <p>{pregunta.pregunta.texto}</p>
            {/* El “sí” aparece donde estaba el otro botón: un doble toque no tiene que borrar */}
            <button type="button" className="btn btn-peligro chico" disabled={haciendo} onClick={(e) => e.timeStamp - abierta.current > 500 && void seguir(pregunta)}>{haciendo ? "Borrando…" : pregunta.pregunta.si}</button>
            <button type="button" className="btn btn-texto" autoFocus disabled={haciendo} onClick={cerrar}>Cancelar</button>
          </div>
        ) : caso.acciones.map((a) => (
          <button
            key={a.texto} type="button" disabled={haciendo} autoFocus={ultima === a.texto} onClick={(e) => tocar(a, e.timeStamp)}
            className={`btn ${caso.acciones.length === 1 ? "btn-borde chico" : a.pregunta ? "btn-peligro chico" : "btn-principal"}`}
          >
            {a.texto}
          </button>
        ))}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </article>
  );
}

type Hacer = (cuerpo: object) => Promise<string | null>;

/** Lo resuelto queda escrito en su lugar: si desapareciera, el siguiente subiría justo debajo del dedo. */
function Casos({ casos, ahora, vacio, hacer }: { casos: Caso[]; ahora: number; vacio: ReactNode; hacer: Hacer }) {
  const [hechos, setHechos] = useState<{ caso: Caso; listo: string }[]>([]);
  const todos = [...casos.map((caso) => ({ caso, listo: null })), ...hechos.filter((h) => !casos.some((c) => c.clave === h.caso.clave))];
  if (!todos.length) return <p className="vacio">{vacio}</p>;
  return (
    <ul className="por-resolver">
      {todos.sort((a, b) => a.caso.orden - b.caso.orden).map(({ caso, listo }) => (
        <li key={caso.clave}>
          {listo ? <p className="resuelto" tabIndex={-1} ref={enfocar}>{listo}</p> : (
            <UnCaso caso={caso} ahora={ahora} onHacer={async (a) => {
              const error = await hacer(a.cuerpo);
              if (!error) setHechos((h) => [...h.filter((x) => x.caso.clave !== caso.clave), { caso, listo: a.listo }]);
              return error;
            }} />
          )}
        </li>
      ))}
    </ul>
  );
}

// ===== La página =====

/** Puede faltar entrar, o haber fallado la conexión. */
function NoSePudo({ error, onReintentar }: { error: string; onReintentar(): void }) {
  const [yo] = useYo();
  return (
    <div className="fallo">
      <p className="error" role="alert">{error}</p>
      {yo && !yo.entro ? <Link className="btn btn-principal" href={paraEntrar("/moderar")}>Entrar</Link>
        : <button type="button" className="btn btn-borde" onClick={onReintentar}>Probar de nuevo</button>}
    </div>
  );
}

export function Moderar() {
  const ahora = useAhora();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista | null>(null);

  const traer = useCallback(() => pedir<Datos>("moderar", { accion: "ver" }).then(
    (d) => {
      setDatos(d);
      setError(null);
      // Se abre en lo primero que haya para hacer
      const n = porHacer(d, Date.now());
      setVista((v) => v ?? LISTA_VISTAS.find((x) => n[x]) ?? "foro");
    },
    (e) => setError(textoError(e)),
  ), []);
  useEffect(() => {
    void traer();
    const alVolver = () => void (!document.hidden && traer());
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [traer]);

  /** Devuelve por qué no se pudo, o null si salió bien. */
  const hacer = useCallback<Hacer>((cuerpo) => pedir<Datos>("moderar", cuerpo).then((d) => { setDatos(d); return null; }, textoError), []);

  if (!datos || !vista) return error ? <NoSePudo error={error} onReintentar={() => void traer()} /> : <RenglonesCargando n={4} />;

  const n = porHacer(datos, ahora);
  const paneles: Record<Vista, ReactNode> = {
    foro: <Casos casos={datos.cola.map(deForo)} ahora={ahora} hacer={hacer} vacio="No hay nada del foro por revisar." />,
    buzon: <Casos casos={datos.buzon.map(deBuzon)} ahora={ahora} hacer={hacer} vacio="No hay sugerencias nuevas." />,
    turnos: <CargarTurnos turnos={datos.turnos} ahora={ahora} onGuardar={(mes, dias) => hacer({ accion: "turnos", mes, dias })} />,
    noticias: <Casos casos={datos.escondidas.map(deNoticia)} ahora={ahora} hacer={hacer} vacio={<>No hay noticias escondidas. Para esconder una, tocá <Icono n="esconder" /> en <Link href="/noticias">Noticias</Link>.</>} />,
    cuentas: <Casos casos={datos.bloqueados.map(deCuenta)} ahora={ahora} hacer={hacer} vacio="No hay cuentas bloqueadas." />,
  };
  return (
    <>
      <Solapas etiqueta="Qué administrar" actual={vista} onElegir={(v) => setVista(v as Vista)} items={LISTA_VISTAS.map((v) => ({ clave: v, texto: n[v] ? `${VISTAS[v]} (${n[v]})` : VISTAS[v] }))} />
      {/* Quedan armadas: al cambiar de solapa no se pierde lo que se estaba cargando */}
      {LISTA_VISTAS.map((v) => <section key={v} hidden={v !== vista} aria-label={VISTAS[v]}>{paneles[v]}</section>)}
    </>
  );
}
