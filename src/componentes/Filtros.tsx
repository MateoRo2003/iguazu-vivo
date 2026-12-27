"use client";

import { BARRIOS, barrioPorId } from "@/lib/barrios";
import { CAPAS_FORO, conCapa, hayFiltro, iconoCapa, nombreCapa, SIN_FILTRO, type Capa, type contar, type Filtro } from "@/lib/filtros";
import { conExtra, nombreExtra, type Extra } from "@/lib/extras";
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

const POR_NOMBRE = [...BARRIOS].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true }));

/** Arriba del mapa va solo lo que está puesto, para poder sacarlo. Lo demás se elige en "Qué ver en el mapa". */
export function Chips({ filtro, extras, onCambio, onExtras }: Pick<Props, "filtro" | "onCambio"> & { extras: Extra[]; onExtras(e: Extra[]): void }) {
  const barrio = barrioPorId(filtro.barrio);
  if (!hayFiltro(filtro) && !extras.length) return null;
  const chip = (clave: string, nombre: string, sacar: () => void) => (
    <button key={clave} className="chip" aria-label={`Sacar ${nombre}`} onClick={sacar}>{nombre} <Icono n="cerrar" /></button>
  );
  return (
    <div className="chips" role="group" aria-label="Lo que elegiste ver">
      {barrio && chip("barrio", barrio.nombre, () => onCambio({ ...filtro, barrio: null }))}
      {filtro.capas.map((c) => chip(c, nombreCapa(c), () => onCambio(conCapa(filtro, c))))}
      {extras.map((e) => chip(`+${e}`, nombreExtra(e), () => onExtras(conExtra(extras, e))))}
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
      <p className="nota">Tocá uno o varios para ver solo eso. Si no elegís ninguno, de lejos se ve lo urgente y al acercar el mapa aparece todo.</p>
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
