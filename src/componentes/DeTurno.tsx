"use client";

import Link from "next/link";
import { Fragment, useState, useSyncExternalStore } from "react";
import { compartir, useAhora } from "@/lib/cliente";
import { comoLlegar, lugarPorId } from "@/lib/lugares";
import { duracion } from "@/lib/textos";
import { DIA, HORA } from "@/lib/tipos";
import { deTurno, FARMACIAS, FUENTE_TURNOS, hastaCuando, llamarA, SIEMPRE_ABIERTA, type Farmacia, type Meses, type Turno } from "@/lib/turnos";
import { Icono } from "./Icono";
import { Renglon } from "./Menu";
import { BotonesTurno, useTurnos } from "./Turno";

/** Los días que se ven de entrada. */
const SE_VEN = 7;
const SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const verEnMapa = (f: Farmacia) => `/?${new URLSearchParams({ ver: "sitio", id: f.sitio })}`;
/** Los turnos arrancan a las 8 de acá: en UTC sigue siendo el mismo día. */
function partes(desde: number) {
  const d = new Date(desde);
  return { semana: SEMANA[d.getUTCDay()], numero: d.getUTCDate(), mes: MESES[d.getUTCMonth()] };
}
/** "domingo 3 de enero" */
const conMes = (desde: number) => {
  const { semana, numero, mes } = partes(desde);
  return `${semana} ${numero} de ${mes}`;
};

/** Cómo se nombra cada día. A la madrugada todavía atiende la de ayer, y la de hoy arranca a las 8. */
function cuando(desde: number, ahora: number): [dia: string, detalle: string] {
  const falta = desde - ahora;
  const { semana, numero, mes } = partes(desde);
  const fecha = `${numero} ${mes.slice(0, 3)}`;
  if (falta <= -16 * HORA) return ["Ahora", "hasta las 8"];
  if (falta <= 0) return ["Hoy", fecha];
  if (falta <= 8 * HORA) return ["Hoy", "desde las 8"];
  return [falta <= 32 * HORA ? "mañana" : semana, fecha];
}

/** Días sin cargar entre dos turnos: que nadie lea un salto como si fueran seguidos. */
function salto(antes: Turno, turno: Turno): string | null {
  const dias = Math.round((turno.desde - antes.hasta) / DIA);
  if (dias < 1) return null;
  const { semana, numero } = partes(antes.hasta);
  return dias === 1 ? `El ${semana} ${numero} no está cargado.` : `Del ${numero} al ${partes(turno.desde - DIA).numero} no están cargados.`;
}

/** Sin `hoy`, la que abre siempre. `falla`: no se sabe porque no se pudieron traer los turnos. */
function Principal({ hoy, sigue, ahora, falla }: { hoy: Turno | null; sigue?: Turno; ahora: number; falla?: boolean }) {
  const f: Farmacia = hoy ? FARMACIAS[hoy.farmacia] : SIEMPRE_ABIERTA;
  const despues = sigue && FARMACIAS[sigue.farmacia];
  const quien = `${f.nombre}, ${f.direccion}${f.tel ? `, ${f.tel}` : ""}`;
  // Con la fecha, y no "mañana": el mensaje se puede leer al otro día
  const mensaje = hoy ? `Farmacia de turno en Puerto Iguazú: ${quien}. Atiende hasta el ${conMes(hoy.hasta)} a las 8 de la mañana.` : `Farmacia abierta las 24 horas en Puerto Iguazú: ${quien}.`;
  return (
    <section className={`turno ${hoy ? "" : "sin-cargar"}`}>
      {falla ? (
        <div className="no-se-sabe" role="alert">
          <p>No pudimos ver cuál está de turno.</p>
          <button type="button" className="enlace" onClick={() => location.reload()}>Probar de nuevo</button>
        </div>
      ) : !hoy && <p className="no-se-sabe">Todavía no sabemos cuál está de turno hoy.</p>}
      <p className="cuando">{hoy ? `Ahora, ${hastaCuando(hoy, ahora)}` : "Esta abre las 24 horas, según Google Maps"}</p>
      <h2 className="nombre">{f.nombre}</h2>
      <p className="direccion">{f.direccion}</p>
      {f.tel && <p className="tel">{f.tel}</p>}
      {hoy && despues && hoy.hasta - ahora < 2 * HORA && (
        <p className="cambia"><strong>Cambia en {duracion(hoy.hasta - ahora)}.</strong> Desde las 8 atiende {despues.nombre}, {despues.direccion}.</p>
      )}
      <BotonesTurno farmacia={f} />
      <div className="enlaces">
        <Link className="enlace" href={verEnMapa(f)}>Ver en el mapa</Link>
        <button type="button" className="enlace" onClick={() => void compartir(mensaje, "/farmacias")}>Compartir</button>
      </div>
      <p className="nota">{f.tel ? "Llamá antes de ir, por si hubo un cambio." : "No tenemos su teléfono. Puede haber cambios de último momento."}</p>
    </section>
  );
}

/** Como el que se pega en la puerta de una farmacia: el día a la izquierda y quién atiende al lado. */
function Horario({ turnos, ahora, falla }: { turnos: Turno[]; ahora: number; falla?: boolean }) {
  const [todos, setTodos] = useState(false);
  const ultimo = turnos.at(-1);
  // Por un par de renglones no vale la pena un botón
  const ven = todos || turnos.length <= SE_VEN + 2 ? turnos : turnos.slice(0, SE_VEN);
  return (
    <section className="horario">
      <h2>Próximos turnos</h2>
      {ultimo ? (
        <>
          <p className="nota">Cambia todos los días a las 8 de la mañana.</p>
          <ol className="renglones">
            {ven.map((t, i) => {
              const f: Farmacia = FARMACIAS[t.farmacia];
              const [dia, detalle] = cuando(t.desde, ahora);
              const falta = i > 0 && salto(ven[i - 1], t);
              return (
                <Fragment key={t.dia}>
                  {falta && <li className="salto">{falta}</li>}
                  <li>
                    <Link className="renglon" href={verEnMapa(f)} aria-current={t.desde <= ahora ? "date" : undefined}>
                      <span className="dia"><strong>{dia}</strong><small>{detalle}</small></span>
                      <span className="renglon-texto"><strong>{f.nombre}</strong><small>{f.direccion}</small></span>
                      {f.tel && <span className="renglon-valor solo-ancho">{f.tel}</span>}
                      <span className="renglon-flecha solo-movil"><Icono n="derecha" /></span>
                    </Link>
                  </li>
                </Fragment>
              );
            })}
          </ol>
          {ven.length < turnos.length
            ? <button type="button" className="btn btn-borde" onClick={() => setTodos(true)}>Ver hasta el {conMes(ultimo.desde)}</button>
            : <p className="nota">El cronograma publicado llega hasta el {conMes(ultimo.desde)}.</p>}
        </>
      ) : (
        <p className="nota">{falla ? "Tampoco pudimos traerlos. Están" : "Todavía no están cargados. Salen a principio de mes"} en <a href={FUENTE_TURNOS} target="_blank" rel="noopener noreferrer">el Instagram de Giofarma</a>.</p>
      )}
    </section>
  );
}

const Siempre = () => (
  <section className="siempre">
    <h2>Abierta las 24 horas</h2>
    <p><strong>{SIEMPRE_ABIERTA.nombre}</strong><br />{SIEMPRE_ABIERTA.direccion}<br />{SIEMPRE_ABIERTA.tel}</p>
    <p className="nota">No entra en los turnos: abre siempre, según Google Maps.</p>
    <div className="botones">
      <a className="btn btn-borde chico" href={llamarA(SIEMPRE_ABIERTA.tel!)}>Llamar</a>
      <a className="btn btn-borde chico" href={comoLlegar(lugarPorId(SIEMPRE_ABIERTA.sitio)!)} target="_blank" rel="noopener noreferrer">Cómo llegar</a>
    </div>
    <Link className="enlace" href={verEnMapa(SIEMPRE_ABIERTA)}>Ver en el mapa</Link>
  </section>
);

/** La que atiende ahora y las que siguen. Se corrige sola a las 8, aunque la página quede abierta. */
export function DeTurno({ meses, cargado }: { meses: Meses; cargado: number }) {
  const ahora = useAhora(cargado);
  const { hoy, siguen } = deTurno(meses, ahora);
  return (
    <>
      <Principal hoy={hoy} sigue={siguen[0]} ahora={ahora} />
      <Horario turnos={hoy ? [hoy, ...siguen] : siguen} ahora={ahora} />
      {hoy && <Siempre />}
    </>
  );
}

const nunca = () => () => {};
/** Lo guardado en el teléfono no está en el servidor: se lee recién cuando la página ya arrancó. */
const useEnNavegador = () => useSyncExternalStore(nunca, () => true, () => false);

const Cargando = () => (
  <section className="turno" role="status">
    <span className="oculto">Viendo cuál está de turno…</span>
    <i className="hueso" style={{ width: "62%" }} />
    <i className="hueso" style={{ width: "48%", height: "2.3rem", margin: "10px 0 8px" }} />
    <i className="hueso" style={{ width: "70%" }} />
    <i className="hueso" style={{ height: 52, margin: "22px 0 60px", borderRadius: 12 }} />
  </section>
);

function Guardado() {
  const meses = useTurnos();
  const ahora = useAhora();
  if (!meses) return <Cargando />;
  if (meses !== "falla") return <DeTurno meses={meses} cargado={ahora} />;
  return (
    <>
      <Principal hoy={null} ahora={ahora} falla />
      <Horario turnos={[]} ahora={ahora} falla />
    </>
  );
}
/** Si el servidor no pudo leer los turnos: lo que quedó guardado en el teléfono. Si tampoco hay, la que abre siempre. */
export const DeTurnoGuardado = () => (useEnNavegador() ? <Guardado /> : <Cargando />);

const RENGLON = { titulo: "Farmacia de turno", href: "/farmacias" };
function ConNombre() {
  const meses = useTurnos();
  const ahora = useAhora();
  const hoy = meses && meses !== "falla" && deTurno(meses, ahora).hoy;
  return <Renglon {...RENGLON} detalle={hoy ? `${FARMACIAS[hoy.farmacia].nombre}, ${hastaCuando(hoy, ahora)}` : "Cuál atiende y las que siguen"} />;
}
/** Para una lista: cuál es, sin tener que entrar. */
export const TurnoEnRenglon = () => (useEnNavegador() ? <ConNombre /> : <Renglon {...RENGLON} detalle="Cuál atiende y las que siguen" />);
