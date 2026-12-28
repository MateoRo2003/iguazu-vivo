"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { barrioPorId } from "@/lib/barrios";
import { entidad, entidadDe } from "@/lib/entidades";
import { capaDe, iconoCapa } from "@/lib/filtros";
import type { Punto } from "@/lib/geo";
import { donde, leQueda, type Aviso } from "@/lib/reportes";
import { claseDe, type EnMapa } from "@/lib/temas";
import { abreviar, antiguedad, duracion, enEsquina, mayuscula, plural } from "@/lib/textos";
import { GRUPOS, LISTA_TIPOS, TIPOS, type Grupo, type TipoReporte } from "@/lib/tipos";
import { Icono } from "./Icono";
import { Renglon, RenglonesCargando } from "./Menu";
import { Titulo } from "./Titulo";

export const LISTA_GRUPOS = Object.keys(GRUPOS) as Grupo[];

const cuantos = (a: Aviso) => (a.zona ? a.reportes.length : a.reportes[0].confirmaciones);
/** De un accidente se informa el tránsito, no el hecho. */
export const nombreDe = (t: TipoReporte) => (t === "accidente" ? "Accidente, tránsito lento" : TIPOS[t].nombre);

/** "Lo confirman 4 vecinos". Un barrio pintado son varios que avisaron lo mismo. */
function respaldo(a: Aviso): string {
  const n = cuantos(a);
  if (a.zona) return `Lo avisaron ${plural(n, "vecino")}`;
  return n ? `Lo ${n === 1 ? "confirma" : "confirman"} ${plural(n, "vecino")}` : "Nadie lo confirmó todavía";
}

/** A la derecha del renglón: hace cuánto y cuántos lo confirman. */
export function Hace({ aviso, ahora }: { aviso: Aviso; ahora: number }) {
  const n = cuantos(aviso);
  return <>{antiguedad(ahora - aviso.reportes[0].creado)}<small>{n ? plural(n, "vecino") : "sin confirmar"}</small></>;
}

/** Una lista de avisos. `sinTipo` cuando el título de arriba ya dice de qué son. */
export function Avisos({ avisos, ahora, sinTipo, onElegir }: { avisos: Aviso[]; ahora: number; sinTipo?: boolean; onElegir(clave: string): void }) {
  return (
    <ul className="renglones">
      {avisos.map((a) => {
        const lugar = enEsquina(donde(a));
        const valor = <Hace aviso={a} ahora={ahora} />;
        return sinTipo
          ? <Renglon key={a.clave} titulo={lugar} valor={valor} onClick={() => onElegir(a.clave)} />
          : <Renglon key={a.clave} icono={TIPOS[a.tipo].icono} clase={a.tipo} titulo={nombreDe(a.tipo)} detalle={lugar} valor={valor} onClick={() => onElegir(a.clave)} />;
      })}
    </ul>
  );
}

/** Publicaciones del foro que hablan de un lugar. */
export const DelForo = ({ posts, ahora, conLugar }: { posts: EnMapa[]; ahora: number; conLugar?: boolean }) => (
  <ul className="renglones">
    {posts.map((p) => (
      <Renglon
        key={p.id} icono={iconoCapa(capaDe(p))} clase={capaDe(p)} titulo={p.titulo} valor={antiguedad(ahora - p.creado)} href={`/foro/${p.id}`}
        detalle={[p.clase && claseDe(p.tema, p.clase)?.nombre, conLugar && enEsquina(abreviar(p.lugar.nombre)), p.comentarios > 0 && plural(p.comentarios, "respuesta")].filter(Boolean).join(", ") || undefined}
      />
    ))}
  </ul>
);

const Seccion = ({ titulo, asoma, children }: { titulo: string; asoma?: "todo" | "titulo"; children: ReactNode }) => (
  <section className="grupo" data-asoma={asoma === "todo" || undefined}><h3 data-asoma={asoma === "titulo" || undefined}>{titulo}</h3>{children}</section>
);

/** Todo lo que hay ahora, por grupos y con lo más nuevo primero. */
export function Lista({ avisos, foro, filtrada, solo, ahora, cargado, sinRed, onElegir, onReportar }: {
  avisos: Aviso[]; foro: EnMapa[]; filtrada: boolean;
  /** Si se eligió un solo problema, no se repite en cada renglón. */
  solo: boolean;
  ahora: number; cargado: boolean; sinRed: boolean; onElegir(clave: string): void; onReportar(): void;
}) {
  if (!cargado) return sinRed ? <p className="vacio">No pudimos traer los avisos. Aparecen solos cuando vuelva la conexión.</p> : <RenglonesCargando />;
  return (
    <>
      {solo ? avisos.length > 0 && <Avisos avisos={avisos} ahora={ahora} sinTipo onElegir={onElegir} />
        : LISTA_GRUPOS.map((g) => {
          const suyos = avisos.filter((a) => TIPOS[a.tipo].grupo === g);
          return suyos.length > 0 && <Seccion key={g} titulo={GRUPOS[g]}><Avisos avisos={suyos} ahora={ahora} onElegir={onElegir} /></Seccion>;
        })}
      {foro.length > 0 && <Seccion titulo="Del foro"><DelForo posts={foro.slice(0, 10)} ahora={ahora} conLugar /></Seccion>}
      {!avisos.length && !foro.length && <p className="vacio">{filtrada ? "Nadie avisó nada de esto por ahora." : "Nadie avisó de nada por ahora."}</p>}
      <button className="btn btn-borde solo-movil" onClick={onReportar}>Avisar algo</button>
    </>
  );
}

/** `chicos`: los doce a la vista en media pantalla, con el nombre corto de las solapas. */
function Tipos({ chicos, onElegir }: { chicos?: boolean; onElegir(t: TipoReporte): void }) {
  return (
    <ul className={`tipos ${chicos ? "chicos" : ""}`}>
      {LISTA_TIPOS.map((t) => (
        <li key={t}><button type="button" onClick={() => onElegir(t)}><span><Icono n={TIPOS[t].icono} /></span>{chicos || TIPOS[t].nombre.length > 14 ? TIPOS[t].corto : TIPOS[t].nombre}</button></li>
      ))}
    </ul>
  );
}

const EMERGENCIA = [["911", "Policía"], ["107", "Ambulancia"], ["100", "Bomberos"]];

export const ElegirTipo = ({ onElegir, onCerrar }: { onElegir(t: TipoReporte): void; onCerrar(): void }) => (
  <>
    <Titulo onVolver={onCerrar}>¿Qué está pasando?</Titulo>
    <Tipos onElegir={onElegir} />
    <p className="nota al-pie">Esta app no avisa a emergencias. Llamá vos: {EMERGENCIA.map(([n, a], i) => <span key={n}>{i > 0 && ", "}<a href={`tel:${n}`}><b>{n}</b></a> {a.toLowerCase()}</span>)}.</p>
  </>
);

/** A quién llamar, según lo que pasa. Acá nadie recibe estos avisos. */
function Emergencia({ tipo }: { tipo: TipoReporte }) {
  const [texto, ...numeros] =
    tipo === "accidente" ? ["Esta app no avisa a emergencias. Si hay heridos, llamá.", "107", "911"]
    : tipo === "arbol" ? ["Si hay un cable caído no te acerques, y llamá a los bomberos.", "100"]
    : tipo === "inundacion" ? ["Esta app no avisa a emergencias. Si hay gente en peligro, llamá.", "100"]
    : [];
  return texto ? <div className="emergencia" data-asoma><p>{texto}</p>{numeros.map((n) => <a key={n} href={`tel:${n}`}><Icono n="telefono" /> {n}</a>)}</div> : null;
}

/** Tocaron una calle en el mapa. */
export function Lugar({ nombre, barrio, cerca, posts, escribir, corregir, ahora, onAviso, onElegir, onBarrio, onCerrar }: {
  nombre: string | null; barrio: string | null; cerca: Aviso[]; posts: EnMapa[]; ahora: number;
  /** Dirección para escribir en el foro sobre este lugar. */
  escribir: string;
  /** Dirección para avisar que el mapa está mal ahí. */
  corregir: string;
  onAviso(clave: string): void; onElegir(t: TipoReporte): void; onBarrio(): void; onCerrar(): void;
}) {
  // La calle va de título y la cuadra abajo: todo junto no entra
  const [calle, ...cuadra] = abreviar(mayuscula(nombre ?? barrio ?? "Este lugar")).split(/, (?=entre |cerca de )/);
  return (
    <>
      <Titulo onVolver={onCerrar}>{calle}</Titulo>
      <div className="datos">
        {cuadra.length > 0 && <p className="lugar">{mayuscula(cuadra[0])}</p>}
        {barrio && <p><button className="enlace" onClick={onBarrio}>{nombre ? barrio : "Ver el barrio"}</button></p>}
      </div>
      {cerca.length > 0 && <Seccion titulo="Ya avisaron acá"><Avisos avisos={cerca} ahora={ahora} onElegir={onAviso} /></Seccion>}
      <Seccion titulo={cerca.length ? "¿Pasa otra cosa?" : "¿Qué está pasando acá?"} asoma="todo"><Tipos chicos onElegir={onElegir} /></Seccion>
      <Seccion titulo={posts.length ? `En el foro, sobre ${nombre ? "esta calle" : "este lugar"}` : "En el foro"}>
        {posts.length > 0 && <DelForo posts={posts.slice(0, 5)} ahora={ahora} />}
        <ul className="renglones suelto"><Renglon titulo={`Preguntar o contar algo de ${nombre ? "esta calle" : "este lugar"}`} href={escribir} /></ul>
      </Seccion>
      <p className="nota">¿La calle tiene otro nombre o falta en el mapa? <Link href={corregir}>Avisanos</Link></p>
    </>
  );
}

/** Eligieron una calle en el buscador: falta decir qué parte. */
export function Calle({ nombre, esquinas, cerca, posts, ahora, onAviso, onEsquina, onCerrar }: {
  nombre: string; esquinas: { con: string; punto: Punto }[]; cerca: Aviso[]; posts: EnMapa[]; ahora: number;
  onAviso(clave: string): void; onEsquina(p: Punto): void; onCerrar(): void;
}) {
  return (
    <>
      <Titulo onVolver={onCerrar}>{abreviar(nombre)}</Titulo>
      <p className="bajada">Tocá la cuadra en el mapa{esquinas.length > 0 && " o elegí una esquina"}.</p>
      {cerca.length > 0 && <Seccion titulo="Ya avisaron en esta calle"><Avisos avisos={cerca} ahora={ahora} onElegir={onAviso} /></Seccion>}
      {posts.length > 0 && <Seccion titulo="En el foro, sobre esta calle"><DelForo posts={posts.slice(0, 5)} ahora={ahora} /></Seccion>}
      {esquinas.length > 0 && (
        <Seccion titulo="Esquina con" asoma="titulo">
          <ul className="indice">
            {esquinas.map((e) => <li key={`${e.con}${e.punto.lat}`}><button type="button" onClick={() => onEsquina(e.punto)}>{abreviar(e.con)}</button></li>)}
          </ul>
        </Seccion>
      )}
    </>
  );
}

export function Marcar({ tipo, lugar, adentro, ocupado, onUbicarme, onConfirmar, onCerrar }: {
  tipo: TipoReporte; lugar: string | null; adentro: boolean; ocupado: boolean;
  onUbicarme(): void; onConfirmar(): void; onCerrar(): void;
}) {
  const { nombre, porBarrio } = TIPOS[tipo];
  return (
    <>
      <Titulo onVolver={onCerrar}>¿Dónde es?</Titulo>
      <p className="bajada">{nombre}. Mové el mapa hasta {porBarrio ? "tu cuadra" : "el lugar"}{porBarrio && ", se avisa por barrio"}.</p>
      <p className={`punto-elegido ${adentro ? "" : "afuera"}`} aria-live="polite"><Icono n="lugar" /> {adentro ? abreviar(mayuscula(lugar ?? "lugar sin nombre en el mapa")) : "Queda fuera de Puerto Iguazú"}</p>
      {tipo === "control" && <p className="nota">Avisá solo dónde está. Si vas manejando, pedíselo a quien te acompaña.</p>}
      {tipo === "accidente" && <p className="nota">Solo se muestra que hay tránsito lento.</p>}
      <Emergencia tipo={tipo} />
      <div className="acciones">
        <button className="btn btn-principal" disabled={ocupado || !adentro} onClick={onConfirmar}>{ocupado ? "Publicando…" : "Publicar"}</button>
        <button className="btn btn-texto" onClick={onUbicarme}>Estoy ahí, usar mi ubicación</button>
      </div>
    </>
  );
}

const TERMINO = {
  nuevo: { titulo: "Ya está en el mapa", texto: "Los vecinos van a confirmar si sigue." },
  sumado: { titulo: "Ya lo habían avisado", texto: "Sumamos tu confirmación." },
  repetido: { titulo: "Ese ya lo avisaste", texto: "Sigue en el mapa." },
};
export type Termino = keyof typeof TERMINO;

/** Recién avisado: que se vea dónde quedó. */
export function Listo({ que, aviso, onOtra, onCompartir, onCerrar }: { que: Termino; aviso?: Aviso; onOtra(): void; onCompartir(): void; onCerrar(): void }) {
  const { titulo, texto } = TERMINO[que];
  return (
    <>
      <Titulo onVolver={onCerrar}>{titulo}</Titulo>
      <p className="bajada">{aviso && `${nombreDe(aviso.tipo)} en ${donde(aviso)}. `}{texto}</p>
      <div className="acciones">
        <button className="btn btn-principal" onClick={onCerrar}>Volver al mapa</button>
        <div className="botones">
          <button className="btn btn-texto" onClick={onOtra}>Avisar otra cosa</button>
          {aviso && <button className="btn btn-texto" onClick={onCompartir}>Compartir</button>}
        </div>
      </div>
    </>
  );
}

/** Para reclamar uno mismo ante quien le corresponde. */
function Reclamar({ aviso }: { aviso: Aviso }) {
  const id = entidadDe(aviso.tipo);
  if (!id) return null;
  const e = entidad(id);
  const { barrio, lat, lng } = aviso.reportes[0];
  // En un corte va el barrio y no el punto, que puede ser la casa de otra persona
  const lugar: Record<string, string> = !TIPOS[aviso.tipo].porBarrio ? { en: `${lat},${lng}` } : barrio ? { barrio } : {};
  return (
    <Seccion titulo={`Le corresponde ${e.a}`}>
      <ul className="renglones">
        <Renglon titulo="Hacer el reclamo" href={`/reclamar?${new URLSearchParams({ asunto: aviso.tipo, ...lugar })}`} />
        {e.telefono && <Renglon titulo="Llamar" valor={e.telefono.ver} href={`tel:${e.telefono.marcar}`} />}
        <Renglon titulo={e.web.texto} href={e.web.url} />
      </ul>
    </Seccion>
  );
}

export function Detalle({ aviso, ahora, propio, voto, ocupado, onVotar, onTambien, onCompartir, onCerrar }: {
  aviso: Aviso; ahora: number; propio: boolean; voto?: "si" | "no"; ocupado: boolean;
  onVotar(v: "si" | "no"): void; onTambien(): void; onCompartir(): void; onCerrar(): void;
}) {
  const r = aviso.reportes[0];
  const barrio = barrioPorId(r.barrio)?.nombre;
  const { nombre, porBarrio, tope: maximo } = TIPOS[aviso.tipo];
  const solo = !aviso.zona;
  const falta = duracion(leQueda(aviso, ahora));
  // El botón que tocaron queda apagado y perdería el foco: pasa a la pregunta, que ya dice lo que respondieron
  const pregunta = useRef<HTMLHeadingElement>(null);
  const antes = useRef(voto);
  useEffect(() => {
    if (antes.current !== voto) pregunta.current?.focus({ preventScroll: true });
    antes.current = voto;
  }, [voto]);
  return (
    <>
      <Titulo onVolver={onCerrar} derecha={<button className="btn btn-texto chico" onClick={onCompartir}>Compartir</button>}>{nombre}</Titulo>
      <div className="datos">
        <p className="lugar">{donde(aviso)}{!porBarrio && r.lugar && barrio && <small>{barrio}</small>}</p>
        <p className="nota">{aviso.tipo === "accidente" && "Tránsito lento en la zona. "}{solo ? "Hace" : "El último, hace"} {antiguedad(ahora - r.creado)}. {propio && solo ? "Lo avisaste vos." : `${respaldo(aviso)}.`}</p>
      </div>
      {propio && solo ? (
        <button className="btn btn-borde" data-asoma disabled={ocupado} onClick={() => onVotar("no")}>Ya no está, sacarlo</button>
      ) : (
        <section className="pregunta" data-asoma>
          <h3 ref={pregunta} tabIndex={-1}>{voto ? `Avisaste que ${voto === "si" ? "sigue" : "ya no está"}` : porBarrio ? "¿Siguen sin " + (aviso.tipo === "luz" ? "luz?" : "agua?") : "¿Sigue ahí?"}</h3>
          <div className="botones">
            <button className="btn btn-borde" disabled={ocupado || Boolean(voto)} aria-pressed={voto === "si"} onClick={() => onVotar("si")}>Sí, sigue</button>
            <button className="btn btn-borde" disabled={ocupado || voto === "no"} aria-pressed={voto === "no"} onClick={() => onVotar("no")}>{porBarrio ? "Ya volvió" : "Ya no está"}</button>
          </div>
          {porBarrio && !propio && <button className="btn btn-texto" onClick={onTambien}>A mí también me pasa</button>}
        </section>
      )}
      <Emergencia tipo={aviso.tipo} />
      {aviso.tipo === "control" && <p>Andá despacio y tené a mano la licencia, la cédula y el seguro. Si tomaste, no manejes.</p>}
      <Reclamar aviso={aviso} />
      <p className="nota">
        {maximo && aviso.reportes.every((x) => x.vence >= x.creado + maximo)
          ? `Se borra solo en ${falta}: estos avisos no quedan más de ${duracion(maximo)}. Si después sigue, avisalo de nuevo.`
          : `Si nadie más lo confirma, se borra solo en ${falta}.`}
      </p>
    </>
  );
}
