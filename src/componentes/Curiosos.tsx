"use client";

import Link from "next/link";
import { BARRIOS, barrioPorId, conBarrio, hectareas, type Barrio } from "@/lib/barrios";
import { comoLlegar, GRUPOS_LUGAR, LUGARES, type LugarUtil } from "@/lib/lugares";
import type { Aviso } from "@/lib/reportes";
import type { EnMapa } from "@/lib/temas";
import { plural } from "@/lib/textos";
import { farmaciaEn, llamarA, SIEMPRE_ABIERTA } from "@/lib/turnos";
import { Renglon } from "./Menu";
import { Avisos, DelForo } from "./Panel";
import { Titulo } from "./Titulo";
import type { Turno } from "./Turno";

const POR_NOMBRE = [...BARRIOS].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true }));
const superficie = (b: Barrio) => {
  const h = hectareas(b);
  return `${h.toLocaleString("es-AR", { maximumFractionDigits: h < 10 ? 1 : 0 })} hectáreas`;
};

export const ListaBarrios = ({ cuantos, onElegir, onCerrar }: { cuantos(id: string): number; onElegir(id: string): void; onCerrar(): void }) => (
  <>
    <Titulo onVolver={onCerrar}>Los {BARRIOS.length} barrios y zonas</Titulo>
    <p className="nota">Una hectárea es más o menos una manzana. ¿Falta alguno? <Link href="/sugerencias?tema=falta">Avisanos</Link></p>
    <ul className="renglones">
      {POR_NOMBRE.map((b) => {
        const n = cuantos(b.id);
        return <Renglon key={b.id} titulo={b.nombre} detalle={superficie(b)} valor={n > 0 ? `${n} en el mapa` : ""} onClick={() => onElegir(b.id)} />;
      })}
    </ul>
  </>
);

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
      <Titulo onVolver={onCerrar}>{conBarrio(barrio)}</Titulo>
      <p className="bajada">{superficie(barrio)}{calles ? `, ${plural(calles, "calle")} con nombre` : ""}.{barrio.aproximado && " El límite es aproximado: no encontramos un plano que lo muestre."}</p>
      <button className="btn btn-borde" data-asoma onClick={onSolo}>Ver solo este barrio en el mapa</button>
      {avisos.length > 0 && <section className="grupo"><h3>Avisos ahora</h3><Avisos avisos={avisos} ahora={ahora} onElegir={onAviso} /></section>}
      {posts.length > 0 && <section className="grupo"><h3>En el foro</h3><DelForo posts={posts.slice(0, 5)} ahora={ahora} conLugar /></section>}
      {sitios.length > 0 && (
        <section className="grupo">
          <h3>Qué hay en la zona</h3>
          <ul className="renglones">{sitios.map((l) => <Renglon key={l.id} icono={GRUPOS_LUGAR[l.grupo].icono} titulo={l.nombre} detalle={l.que} onClick={() => onSitio(l.id)} />)}</ul>
        </section>
      )}
      <p className="nota">¿Está mal marcado o tiene otro nombre? <Link href={`/sugerencias?${new URLSearchParams({ tema: "barrio", barrio: barrio.id })}`}>Avisanos</Link></p>
    </>
  );
}

export function VerSitio({ sitio, turno, onAvisar, onBarrio, onTurno, onCerrar }: {
  sitio: LugarUtil; turno: Turno | null;
  onAvisar(): void; onBarrio(): void; onTurno(): void; onCerrar(): void;
}) {
  const barrio = barrioPorId(sitio.barrio);
  const farmacia = farmaciaEn(sitio.id);
  const siempre = sitio.id === SIEMPRE_ABIERTA.sitio;
  const deTurno = Boolean(turno?.sabida) && turno!.farmacia.sitio === sitio.id;
  return (
    <>
      <Titulo onVolver={onCerrar}>{sitio.nombre}</Titulo>
      <div className="datos">
        {/* Si no se sabe cuál está de turno, de las otras no se dice que no */}
        {siempre || deTurno ? <p className="cuando">{siempre ? "Abre las 24 horas, según Google Maps" : "De turno ahora"}</p>
          : sitio.grupo === "farmacias" && turno?.sabida && <p className="nota">Ahora no está de turno</p>}
        <p className="lugar">{farmacia?.direccion ?? sitio.mas ?? sitio.que}{barrio && <small><button className="enlace" onClick={onBarrio}>{conBarrio(barrio)}</button></small>}</p>
      </div>
      <div className="botones" data-asoma>
        <a className="btn btn-principal" href={comoLlegar(sitio)} target="_blank" rel="noopener noreferrer">Cómo llegar</a>
        {farmacia?.tel && <a className="btn btn-borde" href={llamarA(farmacia.tel)}>Llamar</a>}
      </div>
      <ul className="renglones">
        {sitio.grupo === "farmacias" && !deTurno && <Renglon titulo="Ver cuál está de turno" onClick={onTurno} />}
        {(sitio.grupo === "salud" || sitio.grupo === "seguridad") && <Renglon titulo="Teléfonos útiles" href="/telefonos" />}
        <Renglon titulo="Avisar algo que pasa acá" onClick={onAvisar} />
      </ul>
      <p className="nota">
        {sitio.id.startsWith("f-") ? "Lo ubicamos por la dirección" : "Sale de OpenStreetMap"} y puede estar desactualizado. ¿Está mal?{" "}
        <Link href={`/sugerencias?${new URLSearchParams({ tema: "lugar", sitio: sitio.id })}`}>Avisanos</Link>
      </p>
    </>
  );
}
