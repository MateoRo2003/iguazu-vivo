"use client";

import Link from "next/link";
import { BARRIOS, barrioPorId } from "@/lib/barrios";
import { CLAVE_TRANSITO, conExtra, nombreExtra, TRANSITO_GOOGLE, type Extra } from "@/lib/extras";
import { CAPAS_FORO, conCapa, hayFiltro, nombreCapa, SIN_FILTRO, type Capa, type contar, type Filtro } from "@/lib/filtros";
import { LISTA_GRUPOS_LUGAR, LUGARES } from "@/lib/lugares";
import { plural } from "@/lib/textos";
import { GRUPOS, LISTA_TIPOS, TIPOS, type TipoReporte } from "@/lib/tipos";
import { Icono } from "./Icono";
import { Renglon } from "./Menu";
import { LISTA_GRUPOS } from "./Panel";
import { Solapas } from "./Solapas";
import { Titulo } from "./Titulo";

interface Props {
  filtro: Filtro;
  extras: Extra[];
  onFiltro(f: Filtro): void;
  onExtras(e: Extra[]): void;
}

const TODO = "todo";
const SOLAPAS = [{ clave: TODO, texto: "Todo", icono: "todo" as const }, ...LISTA_TIPOS.map((t) => ({ clave: t, texto: TIPOS[t].corto, icono: TIPOS[t].icono }))];
/** La solapa puesta. Ninguna, si se eligieron varias cosas o algo del foro. */
export const solapaDe = ({ capas }: Filtro) => (!capas.length ? TODO : capas.length === 1 ? capas[0] : "");

/** Un problema a la vez, arriba del mapa y de la lista. */
export const SolapasAvisos = ({ filtro, onFiltro }: Pick<Props, "filtro" | "onFiltro">) => (
  <Solapas etiqueta="Qué avisos ver" items={SOLAPAS} actual={solapaDe(filtro)} onElegir={(c) => onFiltro({ ...filtro, capas: c === TODO ? [] : [c as TipoReporte] })} />
);

/** Sobre el mapa, lo que está puesto y no se ve en las solapas, para poder sacarlo. */
export function Puestos({ filtro, extras, onFiltro, onExtras }: Props) {
  const barrio = barrioPorId(filtro.barrio);
  const capas = solapaDe(filtro) in TIPOS ? [] : filtro.capas;
  if (!barrio && !capas.length && !extras.length) return null;
  const uno = (clave: string, nombre: string, sacar: () => void) => (
    <button key={clave} type="button" className="puesto" aria-label={`Sacar ${nombre}`} onClick={sacar}>{nombre} <Icono n="cerrar" /></button>
  );
  return (
    <div className="puestos" role="group" aria-label="Lo que elegiste ver">
      {barrio && uno("barrio", barrio.nombre, () => onFiltro({ ...filtro, barrio: null }))}
      {capas.map((c) => uno(c, nombreCapa(c), () => onFiltro(conCapa(filtro, c))))}
      {extras.map((e) => uno(`+${e}`, nombreExtra(e), () => onExtras(conExtra(extras, e))))}
    </div>
  );
}

const POR_NOMBRE = [...BARRIOS].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true }));

/** Qué se ve en el mapa. Los avisos se eligen: esconden lo demás. Los lugares se suman. */
export function QueVer({ lugares, filtro, extras, cuentas, onFiltro, onExtras, onIr, onBarrios, onCerrar }: Props & {
  lugares: boolean; cuentas: ReturnType<typeof contar>;
  onIr(ver: "filtros" | "capas"): void; onBarrios(): void; onCerrar(): void;
}) {
  const opcion = (clave: string, texto: string, puesta: boolean, n: number | undefined, alternar: () => void) => (
    <button key={clave} type="button" className="opcion" aria-pressed={puesta} onClick={alternar}>
      <span className="tilde">{puesta && <Icono n="listo" />}</span>{texto}{Boolean(n) && <span className="cuenta">{n}</span>}
    </button>
  );
  const capa = (c: Capa) => opcion(c, c === "foro" ? "Otras publicaciones" : nombreCapa(c), filtro.capas.includes(c), cuentas.capa(c), () => onFiltro(conCapa(filtro, c)));
  const extra = (e: Extra, n?: number) => opcion(e, nombreExtra(e), extras.includes(e), n, () => onExtras(conExtra(extras, e)));
  return (
    <>
      <Titulo onVolver={onCerrar}>Qué ver en el mapa</Titulo>
      <Solapas
        etiqueta="Qué ver en el mapa" actual={lugares ? "capas" : "filtros"} onElegir={(v) => onIr(v as "filtros" | "capas")}
        items={[{ clave: "filtros", texto: "Avisos" }, { clave: "capas", texto: "Barrios y lugares" }]}
      />
      {lugares ? (
        <>
          <p className="nota">Se suman al mapa. Los avisos se siguen viendo.</p>
          <div className="grupo">
            <h3>La ciudad</h3>
            <div className="lista-opciones">
              {opcion("barrios", "Límites y nombres de los barrios", extras.includes("barrios"), undefined, () => onExtras(conExtra(extras, "barrios")))}
              {CLAVE_TRANSITO && extra("transito")}
            </div>
            {CLAVE_TRANSITO && extras.includes("transito") && <p className="nota">Verde: se circula bien. Amarillo y rojo: más lento. Solo hay datos de las avenidas y calles principales.</p>}
            <ul className="renglones seguidos">
              <Renglon titulo={`Lista de los ${BARRIOS.length} barrios`} onClick={onBarrios} />
              {!CLAVE_TRANSITO && <Renglon titulo="Tránsito en Google Maps" href={TRANSITO_GOOGLE} />}
            </ul>
          </div>
          <div className="grupo"><h3>Lugares</h3><div className="lista-opciones">{LISTA_GRUPOS_LUGAR.map((g) => extra(g, LUGARES.filter((l) => l.grupo === g).length))}</div></div>
          <p className="nota">¿Falta algo o está mal? <Link href="/sugerencias?tema=lugar">Avisanos</Link></p>
        </>
      ) : (
        <>
          <div className="campo">
            <label htmlFor="barrio">Barrio</label>
            <select id="barrio" value={filtro.barrio ?? ""} onChange={(e) => onFiltro({ ...filtro, barrio: e.target.value || null })}>
              <option value="">Toda la ciudad</option>
              {POR_NOMBRE.map((b) => {
                const n = cuentas.barrio(b.id);
                return <option key={b.id} value={b.id}>{b.nombre}{n > 0 && ` (${n})`}</option>;
              })}
            </select>
          </div>
          <p className="nota">Elegí uno o varios para ver solo eso.</p>
          {LISTA_GRUPOS.map((g) => <div key={g} className="grupo"><h3>{GRUPOS[g]}</h3><div className="lista-opciones">{LISTA_TIPOS.filter((t) => TIPOS[t].grupo === g).map(capa)}</div></div>)}
          <div className="grupo"><h3>Foro</h3><div className="lista-opciones">{CAPAS_FORO.map(capa)}</div></div>
        </>
      )}
      <div className="botones al-pie">
        <button className="btn btn-principal" onClick={onCerrar}>{lugares || !hayFiltro(filtro) ? "Ver el mapa" : cuentas.total ? `Ver ${plural(cuentas.total, "resultado")}` : "No hay nada: ver el mapa"}</button>
        {(lugares ? extras.length > 0 : hayFiltro(filtro)) && <button className="btn btn-borde" onClick={() => (lugares ? onExtras([]) : onFiltro(SIN_FILTRO))}>Sacar todo</button>}
      </div>
    </>
  );
}
