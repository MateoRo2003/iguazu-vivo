"use client";

import Link from "next/link";
import { barrioPorId } from "@/lib/barrios";
import type { Punto } from "@/lib/geo";
import { capaDe, iconoCapa } from "@/lib/filtros";
import { entidad, entidadDe } from "@/lib/entidades";
import { leQueda, titulo, type Aviso } from "@/lib/reportes";
import { claseDe, type EnMapa } from "@/lib/temas";
import { duracion, mayuscula, plural } from "@/lib/textos";
import { DIA, GRUPOS, LISTA_TIPOS, PARA_CONFIRMAR, TIPOS, type Grupo, type TipoReporte } from "@/lib/tipos";
import { Icono } from "./Icono";

const vecinos = (n: number) => plural(n, "vecino");
export const LISTA_GRUPOS = Object.keys(GRUPOS) as Grupo[];

function respaldo(a: Aviso): string {
  if (a.zona) return `Lo reportaron ${vecinos(a.reportes.length)}`;
  const n = a.reportes[0].confirmaciones;
  if (n >= PARA_CONFIRMAR) return `Confirmado por ${vecinos(n)}`;
  return n ? `Lo ${n === 1 ? "confirmó" : "confirmaron"} ${vecinos(n)}` : "Sin confirmar todavía";
}

export function Titulo({ children, onCerrar }: { children: React.ReactNode; onCerrar(): void }) {
  return (
    <div className="detalle-titulo">
      <h2>{children}</h2>
      <button className="cerrar" aria-label="Cerrar" onClick={onCerrar}><Icono n="cerrar" /></button>
    </div>
  );
}

export function Avisos({ avisos, ahora, onElegir }: { avisos: Aviso[]; ahora: number; onElegir(clave: string): void }) {
  return (
    <ul className="lista">
      {avisos.map((a) => (
        <li key={a.clave}>
          <button onClick={() => onElegir(a.clave)}>
            <span className={`punto ${a.tipo}`} ><Icono n={TIPOS[a.tipo].icono} /></span>
            <span>
              <strong>{titulo(a)}</strong>
              <small>hace {duracion(ahora - a.reportes[0].creado)} · {respaldo(a)}{leQueda(a, ahora) < DIA && ` · se borra en ${duracion(leQueda(a, ahora))}`}</small>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Publicaciones del foro que hablan de un lugar. */
export function DelForo({ posts, ahora, conLugar }: { posts: EnMapa[]; ahora: number; conLugar?: boolean }) {
  return (
    <ul className="lista">
      {posts.map((p) => (
        <li key={p.id}>
          <Link href={`/foro/${p.id}`}>
            <span className={`punto ${capaDe(p)}`}><Icono n={iconoCapa(capaDe(p))} /></span>
            <span>
              <strong>{p.titulo}</strong>
              <small>{p.clase && `${claseDe(p.tema, p.clase)?.nombre} · `}{conLugar && `${p.lugar.nombre} · `}hace {duracion(ahora - p.creado)} · {p.comentarios ? plural(p.comentarios, "respuesta") : "sin respuestas"}</small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Lista({ avisos, foro, filtro, ahora, cargado, onElegir, onReportar, onQuitarFiltro, onCerrar }: {
  avisos: Aviso[]; foro: EnMapa[]; filtro: string; ahora: number; cargado: boolean;
  onElegir(clave: string): void; onReportar(): void; onQuitarFiltro(): void; onCerrar?(): void;
}) {
  return (
    <>
      {onCerrar ? <Titulo onCerrar={onCerrar}>Qué pasa ahora</Titulo> : <h2>Qué pasa ahora</h2>}
      {filtro && <p className="nota">Solo: {filtro}. <button className="enlace" onClick={onQuitarFiltro}>Ver todo</button></p>}
      {avisos.length ? (
        <Avisos avisos={avisos} ahora={ahora} onElegir={onElegir} />
      ) : filtro ? (
        cargado && !foro.length && <p className="vacio">No hay nada de eso por ahora.</p>
      ) : (
        cargado && <p className="vacio">Nadie avisó de nada por ahora. Si ves algo, tocá la calle en el mapa.</p>
      )}
      {foro.length > 0 && (
        <section>
          <h3>En el foro, con lugar en el mapa</h3>
          <DelForo posts={foro.slice(0, 10)} ahora={ahora} conLugar />
        </section>
      )}
      <button className="btn btn-principal" disabled={!cargado} onClick={onReportar}>Avisar algo</button>
      <Link className="btn btn-borde btn-icono" href="/noticias"><Icono n="noticias" /> Noticias de Iguazú</Link>
      <Link className="btn btn-borde btn-icono" href="/reclamar"><Icono n="escribir" /> Hacer un reclamo</Link>
      <Link className="btn btn-borde btn-icono" href="/metricas"><Icono n="metricas" /> Ver las métricas</Link>
    </>
  );
}

function Tipos({ onElegir }: { onElegir(t: TipoReporte): void }) {
  return LISTA_GRUPOS.map((g) => (
    <section key={g} className="grupo">
      <h3>{GRUPOS[g]}</h3>
      <div className="tipos">
        {LISTA_TIPOS.filter((t) => TIPOS[t].grupo === g).map((t) => (
          <button key={t} className="tipo" onClick={() => onElegir(t)}>
            <span className={`punto ${t}`} ><Icono n={TIPOS[t].icono} /></span>
            {TIPOS[t].nombre}
          </button>
        ))}
      </div>
    </section>
  ));
}

export function ElegirTipo({ onElegir, onCerrar }: { onElegir(t: TipoReporte): void; onCerrar(): void }) {
  return (
    <>
      <p className="paso">Paso 1 de 2</p>
      <Titulo onCerrar={onCerrar}>¿Qué está pasando?</Titulo>
      <Tipos onElegir={onElegir} />
    </>
  );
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
  return (
    <>
      <Titulo onCerrar={onCerrar}>{mayuscula(nombre ?? barrio ?? "Este lugar")}</Titulo>
      {barrio && <p className="nota"><button className="enlace" onClick={onBarrio}>{barrio}</button></p>}
      {cerca.length > 0 && (
        <section>
          <h3>Ya avisaron acá</h3>
          <Avisos avisos={cerca} ahora={ahora} onElegir={onAviso} />
        </section>
      )}
      {posts.length > 0 && (
        <section>
          <h3>En el foro, sobre {nombre ? "esta calle" : "este lugar"}</h3>
          <DelForo posts={posts.slice(0, 5)} ahora={ahora} />
        </section>
      )}
      <Link className="btn btn-borde btn-icono" href={escribir}><Icono n="escribir" /> Escribir en el foro sobre {nombre ? "esta calle" : "este lugar"}</Link>
      <h3>¿Hay un problema? Avisá qué pasa</h3>
      <Tipos onElegir={onElegir} />
      <p className="nota">¿La calle tiene otro nombre o falta en el mapa? <Link href={corregir}>Avisanos</Link>.</p>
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
      <Titulo onCerrar={onCerrar}>{nombre}</Titulo>
      <p className="nota">Para avisar o escribir algo, tocá la cuadra en el mapa{esquinas.length > 0 && " o elegí una esquina"}.</p>
      {cerca.length > 0 && (
        <section>
          <h3>Ya avisaron en esta calle</h3>
          <Avisos avisos={cerca} ahora={ahora} onElegir={onAviso} />
        </section>
      )}
      {posts.length > 0 && (
        <section>
          <h3>En el foro, sobre esta calle</h3>
          <DelForo posts={posts.slice(0, 5)} ahora={ahora} />
        </section>
      )}
      {esquinas.length > 0 && (
        <section className="grupo">
          <h3>Esquina con</h3>
          <div className="esquinas">
            {esquinas.map((e) => <button key={`${e.con}${e.punto.lat}`} className="chip" onClick={() => onEsquina(e.punto)}>{e.con}</button>)}
          </div>
        </section>
      )}
    </>
  );
}

export function Marcar({ tipo, donde, adentro, revisar, ocupado, onUbicarme, onConfirmar, onCerrar }: {
  tipo: TipoReporte; donde: string | null; adentro: boolean; revisar: boolean; ocupado: boolean;
  onUbicarme(): void; onConfirmar(): void; onCerrar(): void;
}) {
  const t = TIPOS[tipo];
  return (
    <>
      <p className="paso">{revisar ? "Revisá el lugar" : "Paso 2 de 2: ¿dónde?"}</p>
      <Titulo onCerrar={onCerrar}><Icono n={t.icono} /> {t.nombre}</Titulo>
      <p className="donde" aria-live="polite">{adentro ? (donde ?? "Lugar sin nombre en el mapa") : "Ese punto queda fuera de Puerto Iguazú"}</p>
      <p className="nota">¿No es ahí? Tocá {t.porBarrio ? "tu cuadra" : "la calle"} o mové el mapa.</p>
      {tipo === "accidente" && <p className="nota">Solo se muestra que hay tránsito lento. Si hay heridos, llamá al <a href="tel:911">911</a> o al <a href="tel:107">107</a>.</p>}
      {tipo === "control" && <p className="nota">Avisá solo dónde está. Si vas manejando, pedíselo a quien te acompaña.</p>}
      {tipo === "arbol" && <p className="nota">Si hay un cable caído, no te acerques y llamá al <a href="tel:100">100</a>.</p>}
      <div className="botones">
        <button className="btn btn-principal" disabled={ocupado || !adentro} onClick={onConfirmar}>Avisar</button>
        <button className="btn btn-borde" onClick={onUbicarme}>Estoy ahí</button>
      </div>
    </>
  );
}

/** Para reclamar uno mismo ante quien le corresponde, sin salir de la página. */
function Reclamar({ aviso }: { aviso: Aviso }) {
  const id = entidadDe(aviso.tipo);
  if (!id) return null;
  const e = entidad(id);
  const { barrio, lat, lng } = aviso.reportes[0];
  // En un corte va el barrio y no el punto, que puede ser la casa de otra persona
  const lugar: Record<string, string> = !TIPOS[aviso.tipo].porBarrio ? { en: `${lat},${lng}` } : barrio ? { barrio } : {};
  return (
    <section className="grupo">
      <h3>Le corresponde {e.a}</h3>
      <Link className="btn btn-borde btn-icono" href={`/reclamar?${new URLSearchParams({ asunto: aviso.tipo, ...lugar })}`}><Icono n="escribir" /> Hacer el reclamo</Link>
      <div className="botones">
        {e.telefono && <a className="btn btn-borde btn-icono" href={`tel:${e.telefono.marcar}`}>{e.telefono.ver}</a>}
        <a className="btn btn-borde btn-icono" href={e.web.url} target="_blank" rel="noreferrer">Su página</a>
      </div>
    </section>
  );
}

export function Detalle({ aviso, ahora, propio, voto, ocupado, onVotar, onTambien, onCompartir, onCerrar }: {
  aviso: Aviso; ahora: number; propio: boolean; voto?: "si" | "no"; ocupado: boolean;
  onVotar(v: "si" | "no"): void; onTambien(): void; onCompartir(): void; onCerrar(): void;
}) {
  const r = aviso.reportes[0];
  const barrio = barrioPorId(r.barrio)?.nombre;
  const { porBarrio, tope } = TIPOS[aviso.tipo];
  const solo = !aviso.zona;
  return (
    <>
      <Titulo onCerrar={onCerrar}><Icono n={TIPOS[aviso.tipo].icono} /> {titulo(aviso)}</Titulo>
      <p>{respaldo(aviso)}. {solo ? "Reportado" : "El último, reportado"} hace {duracion(ahora - r.creado)}{!porBarrio && r.lugar && barrio ? `, en ${barrio}` : ""}.</p>
      {aviso.tipo === "control" && <p>Andá despacio y tené a mano la licencia, la cédula y el seguro. Si tomaste, no manejes.</p>}
      {propio && solo ? (
        <button className="btn btn-borde" disabled={ocupado} onClick={() => onVotar("no")}>Sacar mi reporte</button>
      ) : (
        <div className="botones">
          <button className="btn btn-principal" disabled={ocupado || Boolean(voto)} onClick={() => onVotar("si")}>Sigue así</button>
          <button className="btn btn-borde" disabled={ocupado || voto === "no"} onClick={() => onVotar("no")}>Ya no está</button>
        </div>
      )}
      {voto && !propio && <p className="nota">Ya avisaste: {voto === "si" ? "sigue así" : "ya no está"}. Gracias.</p>}
      <p className="nota">
        {tope && aviso.reportes.every((x) => x.vence >= x.creado + tope)
          ? `Se borra solo en ${duracion(leQueda(aviso, ahora))}: estos avisos no quedan más de ${duracion(tope)}. Si después sigue, avisalo de nuevo.`
          : `Si nadie más avisa, se borra solo en ${duracion(leQueda(aviso, ahora))}.`}
      </p>
      <div className="enlaces">
        <button className="enlace" onClick={onCompartir}>Compartir</button>
        {porBarrio && !propio && <button className="enlace" onClick={onTambien}>A mí también me pasa</button>}
      </div>
      <Reclamar aviso={aviso} />
    </>
  );
}
