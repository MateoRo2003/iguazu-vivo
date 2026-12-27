"use client";

import Link from "next/link";
import { BARRIOS, barrioPorId, conBarrio, hectareas, type Barrio } from "@/lib/barrios";
import { CLAVE_TRANSITO, conExtra, iconoExtra, nombreExtra, TRANSITO_GOOGLE, type Extra } from "@/lib/extras";
import { comoLlegar, GRUPOS_LUGAR, LISTA_GRUPOS_LUGAR, LUGARES, type LugarUtil } from "@/lib/lugares";
import type { Aviso } from "@/lib/reportes";
import type { EnMapa } from "@/lib/temas";
import { plural } from "@/lib/textos";
import { farmaciaEn, llamarA } from "@/lib/turnos";
import { Icono } from "./Icono";
import { Avisos, DelForo, Titulo } from "./Panel";

const POR_NOMBRE = [...BARRIOS].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true }));
const superficie = (b: Barrio) => {
  const h = hectareas(b);
  return `${h.toLocaleString("es-AR", { maximumFractionDigits: h < 10 ? 1 : 0 })} ha`;
};

/** Cosas para sumar al mapa. No esconden los avisos. */
export function Capas({ extras, onCambio, onBarrios, onCerrar }: { extras: Extra[]; onCambio(e: Extra[]): void; onBarrios(): void; onCerrar(): void }) {
  const boton = (e: Extra, n?: number) => (
    <button key={e} className="tipo" aria-pressed={extras.includes(e)} onClick={() => onCambio(conExtra(extras, e))}>
      <span className={`punto ${e}`}><Icono n={iconoExtra(e)} /></span>
      <span>{nombreExtra(e)}</span>
      <b className="cuenta">{n}</b>
    </button>
  );
  return (
    <>
      <p className="nota">Tocá lo que quieras ver dibujado en el mapa. Los avisos se siguen viendo.</p>
      <section className="grupo">
        <h3>La ciudad</h3>
        <div className="tipos">
          {boton("barrios", BARRIOS.length)}
          {CLAVE_TRANSITO ? boton("transito") : (
            <a className="tipo" href={TRANSITO_GOOGLE} target="_blank" rel="noopener noreferrer">
              <span className="punto transito"><Icono n="auto" /></span>
              <span>Tránsito <small>en Google Maps</small></span>
            </a>
          )}
        </div>
        {CLAVE_TRANSITO && extras.includes("transito") && <p className="nota">Verde: se circula bien. Amarillo y rojo: más lento. Solo hay datos de las avenidas y calles principales.</p>}
        <button className="btn btn-borde btn-icono" onClick={onBarrios}><Icono n="mapa" /> Lista de los {BARRIOS.length} barrios</button>
      </section>
      <section className="grupo">
        <h3>Lugares útiles</h3>
        <div className="tipos">{LISTA_GRUPOS_LUGAR.map((g) => boton(g, LUGARES.filter((l) => l.grupo === g).length))}</div>
      </section>
      <p className="nota">¿Falta algo o está mal? <Link href="/sugerencias?tema=lugar">Avisanos</Link>.</p>
      <div className="botones al-pie">
        <button className="btn btn-principal" onClick={onCerrar}>Ver el mapa</button>
        {extras.length > 0 && <button className="btn btn-borde" onClick={() => onCambio([])}>Sacar todo</button>}
      </div>
    </>
  );
}

export function ListaBarrios({ cuantos, onElegir, onCerrar }: { cuantos(id: string): number; onElegir(id: string): void; onCerrar(): void }) {
  return (
    <>
      <Titulo onCerrar={onCerrar}>Los {BARRIOS.length} barrios y zonas</Titulo>
      <p className="nota">1 ha (hectárea) es más o menos una manzana.</p>
      <ul className="lista">
        {POR_NOMBRE.map((b) => {
          const n = cuantos(b.id);
          return (
            <li key={b.id}>
              <button onClick={() => onElegir(b.id)}>
                <span><strong>{b.nombre}</strong><small>{superficie(b)}{n > 0 && ` · ${plural(n, "cosa")} en el mapa`}</small></span>
              </button>
            </li>
          );
        })}
      </ul>
      <Link className="btn btn-borde btn-icono" href="/sugerencias?tema=falta"><Icono n="idea" /> Falta un barrio</Link>
    </>
  );
}

export function VerBarrio({ barrio, calles, avisos, posts, ahora, onAviso, onSitio, onSolo, onCerrar }: {
  barrio: Barrio;
  /** Cuántas calles con nombre pasan por ahí. null mientras se cargan. */
  calles: number | null;
  avisos: Aviso[]; posts: EnMapa[]; ahora: number;
  onAviso(clave: string): void; onSitio(id: string): void; onSolo(): void; onCerrar(): void;
}) {
  const sitios = LUGARES.filter((l) => l.barrio === barrio.id && l.grupo !== "colectivos" && l.nombre !== l.que);
  return (
    <>
      <Titulo onCerrar={onCerrar}>{conBarrio(barrio)}</Titulo>
      <p>{superficie(barrio)}{calles ? ` · ${plural(calles, "calle")} con nombre` : ""}</p>
      {barrio.aproximado && <p className="nota">El límite es aproximado: no encontramos un plano que lo muestre.</p>}
      <button className="btn btn-principal" onClick={onSolo}>Ver solo este barrio</button>
      {avisos.length > 0 && <section><h3>Avisos ahora</h3><Avisos avisos={avisos} ahora={ahora} onElegir={onAviso} /></section>}
      {posts.length > 0 && <section><h3>En el foro</h3><DelForo posts={posts.slice(0, 5)} ahora={ahora} conLugar /></section>}
      {sitios.length > 0 && (
        <section className="grupo">
          <h3>Qué hay en la zona</h3>
          <div className="esquinas">
            {sitios.map((l) => <button key={l.id} className="chip" onClick={() => onSitio(l.id)}><Icono n={GRUPOS_LUGAR[l.grupo].icono} /> {l.nombre}</button>)}
          </div>
        </section>
      )}
      <Link className="btn btn-borde btn-icono" href={`/sugerencias?${new URLSearchParams({ tema: "barrio", barrio: barrio.id })}`}><Icono n="idea" /> Está mal marcado o tiene otro nombre</Link>
    </>
  );
}

export function VerSitio({ sitio, onAvisar, onBarrio, onCerrar }: { sitio: LugarUtil; onAvisar(): void; onBarrio(): void; onCerrar(): void }) {
  const barrio = barrioPorId(sitio.barrio);
  const farmacia = farmaciaEn(sitio.id);
  return (
    <>
      <Titulo onCerrar={onCerrar}><Icono n={GRUPOS_LUGAR[sitio.grupo].icono} /> {sitio.nombre}</Titulo>
      <p>{sitio.mas ?? sitio.que}{barrio && <> · <button className="enlace" onClick={onBarrio}>{conBarrio(barrio)}</button></>}{farmacia && <><br />{farmacia.direccion}</>}</p>
      <div className="botones">
        <a className="btn btn-principal btn-icono" href={comoLlegar(sitio)} target="_blank" rel="noopener noreferrer"><Icono n="ida" /> Cómo llegar</a>
        {farmacia?.tel && <a className="btn btn-borde btn-icono" href={llamarA(farmacia.tel)}><Icono n="telefono" /> Llamar</a>}
        <button className="btn btn-borde" onClick={onAvisar}>Avisar algo acá</button>
      </div>
      {(sitio.grupo === "salud" || sitio.grupo === "seguridad") && <Link className="btn btn-borde btn-icono" href="/telefonos"><Icono n="telefono" /> Teléfonos útiles</Link>}
      {sitio.grupo === "farmacias" && <Link className="btn btn-borde btn-icono" href="/farmacias"><Icono n="farmacia" /> Cuál está de turno</Link>}
      <p className="nota">
        {sitio.id.startsWith("f-") ? "Lo ubicamos por la dirección" : "Sale de OpenStreetMap"} y puede estar desactualizado. ¿Está mal?{" "}
        <Link href={`/sugerencias?${new URLSearchParams({ tema: "lugar", sitio: sitio.id })}`}>Avisanos</Link>.
      </p>
    </>
  );
}
