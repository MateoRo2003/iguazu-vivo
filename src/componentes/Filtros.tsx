"use client";

import { BARRIOS, barrioPorId } from "@/lib/barrios";
import { CAPAS_FORO, conCapa, hayFiltro, iconoCapa, nombreCapa, SIN_FILTRO, type Capa, type contar, type Filtro } from "@/lib/filtros";
import { conExtra, iconoExtra, nombreExtra, type Extra } from "@/lib/extras";
import { GRUPOS, LISTA_TIPOS, TIPOS } from "@/lib/tipos";
import { plural } from "@/lib/textos";
import { Icono } from "./Icono";
import { LISTA_GRUPOS, Titulo } from "./Panel";

type Cuentas = ReturnType<typeof contar>;
interface Props {
  filtro: Filtro;
  cuentas: Cuentas;
  onCambio(f: Filtro): void;
}

const CAPAS: Capa[] = [...LISTA_TIPOS, ...CAPAS_FORO];
const POR_NOMBRE = [...BARRIOS].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true }));

/** Atajos arriba del mapa: lo que hay ahora. El resto está en "Filtrar". */
export function Chips({ filtro, cuentas, extras, onCambio, onExtras, onCapas }: Props & { extras: Extra[]; onExtras(e: Extra[]): void; onCapas(): void }) {
  const barrio = barrioPorId(filtro.barrio);
  return (
    <div className="chips" role="group" aria-label="Qué mostrar en el mapa">
      {(hayFiltro(filtro) || cuentas.total > 0) && <button className="chip" aria-pressed={!hayFiltro(filtro)} onClick={() => onCambio(SIN_FILTRO)}>Todo</button>}
      {barrio && (
        <button className="chip" aria-pressed aria-label={`Quitar el filtro de ${barrio.nombre}`} onClick={() => onCambio({ ...filtro, barrio: null })}>
          {barrio.nombre} <Icono n="cerrar" />
        </button>
      )}
      {CAPAS.map((c) => {
        const n = cuentas.capa(c);
        const puesto = filtro.capas.includes(c);
        return (n > 0 || puesto) && (
          <button key={c} className="chip" aria-pressed={puesto} onClick={() => onCambio(conCapa(filtro, c))}>
            <Icono n={iconoCapa(c)} /> {nombreCapa(c)} <b>{n}</b>
          </button>
        );
      })}
      {(["barrios", ...extras.filter((e) => e !== "barrios")] as Extra[]).map((e) => (
        <button key={e} className="chip" aria-pressed={extras.includes(e)} onClick={() => onExtras(conExtra(extras, e))}>
          <Icono n={iconoExtra(e)} /> {nombreExtra(e)}{extras.includes(e) && <Icono n="cerrar" />}
        </button>
      ))}
      <button className="chip" onClick={onCapas}><Icono n="mas" /> Más para ver</button>
    </div>
  );
}

/** Los filtros esconden lo demás; las capas suman cosas al mapa. */
export function Solapas({ capas, onIr, onCerrar }: { capas: boolean; onIr(ver: "filtros" | "capas"): void; onCerrar(): void }) {
  return (
    <>
      <Titulo onCerrar={onCerrar}>Qué ver en el mapa</Titulo>
      <div className="solapas" role="group" aria-label="Qué ver en el mapa">
        <button aria-pressed={!capas} onClick={() => onIr("filtros")}>Filtrar avisos</button>
        <button aria-pressed={capas} onClick={() => onIr("capas")}>Sumar al mapa</button>
      </div>
    </>
  );
}

export function Filtros({ filtro, cuentas, onCambio, onCerrar }: Props & { onCerrar(): void }) {
  const boton = (c: Capa) => (
    <button key={c} className="tipo" aria-pressed={filtro.capas.includes(c)} onClick={() => onCambio(conCapa(filtro, c))}>
      <span className={`punto ${c}`}><Icono n={iconoCapa(c)} /></span>
      <span>{c === "foro" ? "Otras publicaciones" : nombreCapa(c)}</span>
      <b className="cuenta">{cuentas.capa(c) || ""}</b>
    </button>
  );
  return (
    <>
      <div className="campo">
        <label htmlFor="barrio">Barrio</label>
        <select id="barrio" value={filtro.barrio ?? ""} onChange={(e) => onCambio({ ...filtro, barrio: e.target.value || null })}>
          <option value="">Toda la ciudad</option>
          {POR_NOMBRE.map((b) => {
            const n = cuentas.barrio(b.id);
            return <option key={b.id} value={b.id}>{b.nombre}{n > 0 && ` (${n})`}</option>;
          })}
        </select>
      </div>
      <p className="nota">Tocá uno o varios para ver solo eso. Si no elegís ninguno, se ve todo.</p>
      {LISTA_GRUPOS.map((g) => (
        <section key={g} className="grupo">
          <h3>{GRUPOS[g]}</h3>
          <div className="tipos">{LISTA_TIPOS.filter((t) => TIPOS[t].grupo === g).map(boton)}</div>
        </section>
      ))}
      <section className="grupo">
        <h3>Foro</h3>
        <div className="tipos">{CAPAS_FORO.map(boton)}</div>
      </section>
      <div className="botones al-pie">
        <button className="btn btn-principal" onClick={onCerrar}>{cuentas.total ? `Ver ${plural(cuentas.total, "resultado")}` : "No hay nada: ver el mapa"}</button>
        {hayFiltro(filtro) && <button className="btn btn-borde" onClick={() => onCambio(SIN_FILTRO)}>Quitar filtros</button>}
      </div>
    </>
  );
}
