"use client";

import { useRef, useState } from "react";
import { mayuscula, plural } from "@/lib/textos";
import { HORA } from "@/lib/tipos";
import { completar, diaCorto, diasDe, FARMACIAS, FUENTE_TURNOS, LISTA_FARMACIAS, mesDe, mesSiguiente, nombreMes, type FarmaciaId, type Mes, type Meses } from "@/lib/turnos";
import { Icono } from "./Icono";

/** Una vez por mes: se copia el cronograma que publica Giofarma. No se guarda nada hasta tocar “Guardar”. */
export function CargarTurnos({ turnos, ahora, onGuardar }: { turnos: Meses; ahora: number; onGuardar(mes: string, dias: Mes): Promise<string | null> }) {
  const este = mesDe(ahora);
  const meses = [este, mesSiguiente(este)];
  // El turno cambia a las 8 (UTC-3): antes de esa hora todavía corre el de ayer
  const corre = new Date(ahora - 11 * HORA).toISOString().slice(0, 10);
  const fecha = (m: string, i: number) => `${m}-${String(i + 1).padStart(2, "0")}`;
  const guardados = (m: string): Mes => Array.from({ length: diasDe(m) }, (_, i) => turnos[m]?.[i] ?? null);
  const faltan = (m: string) => guardados(m).filter((f, i) => !f && fecha(m, i) >= corre).length;

  // Se abre en el primero que tenga algún día sin cargar
  const [mes, setMes] = useState(() => meses.find(faltan) ?? este);
  const [borradores, setBorradores] = useState<Meses>({});
  /** El último día elegido: ahí se ofrece seguir el orden. */
  const [tocado, setTocado] = useState<number | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; mal?: boolean; descartado?: Mes } | null>(null);
  /** Al desaparecer el botón que se tocó, el teclado sigue desde la barra de abajo. */
  const barra = useRef<HTMLDivElement>(null);
  const irALaBarra = () => barra.current?.focus({ preventScroll: true });

  const antes = guardados(mes);
  const dias = borradores[mes] ?? antes;
  const cambiados = dias.filter((f, i) => f !== antes[i]).length;
  const completos = completar(dias, dias.length);
  const hayHuecos = completos.some((f, i) => f !== dias[i]);
  const pasados = dias.filter((_, i) => fecha(mes, i) < corre).length;

  function cambiar(nuevos: Mes | null, i: number | null = null) {
    setBorradores((b) => {
      const otros = { ...b };
      if (nuevos) otros[mes] = nuevos;
      else delete otros[mes];
      return otros;
    });
    setTocado(i);
    setAviso(null);
  }
  const elegirMes = (m: string) => { setMes(m); setTocado(null); setAviso(null); };
  const desdeAca = (i: number): Mes => [...dias.slice(0, i), ...completar([dias[i]], dias.length - i)];

  async function guardar() {
    setGuardando(true);
    const error = await onGuardar(mes, dias);
    setGuardando(false);
    if (error) return setAviso({ texto: error, mal: true });
    cambiar(null);
    setAviso({ texto: `${mayuscula(nombreMes(mes))} quedó guardado. Ya lo ven todos.` });
    irALaBarra();
  }

  const renglon = (i: number) => {
    const dia = fecha(mes, i);
    const sigue = tocado === i && dias[i] ? desdeAca(i) : null;
    return (
      <li key={dia}>
        <label>
          <span>{diaCorto(dia)}</span>
          <select value={dias[i] ?? ""} onChange={(e) => cambiar(dias.map((x, j) => (j === i ? ((e.target.value || null) as FarmaciaId | null) : x)), i)}>
            <option value="">Sin cargar</option>
            {LISTA_FARMACIAS.map((id) => <option key={id} value={id}>{FARMACIAS[id].nombre}</option>)}
          </select>
        </label>
        {sigue?.some((f, j) => f !== dias[j]) && <button type="button" className="enlace" onClick={(e) => { e.currentTarget.closest("li")?.querySelector("select")?.focus(); cambiar(sigue); }}>Seguir el orden desde acá</button>}
      </li>
    );
  };

  return (
    <>
      <div className="opciones" role="group" aria-label="Qué mes cargar">
        {meses.map((m) => (
          <button key={m} type="button" className="opcion" aria-pressed={m === mes} onClick={() => elegirMes(m)}>
            <span>{mayuscula(nombreMes(m))}<small>{borradores[m] ? "Sin guardar" : faltan(m) ? `Faltan ${plural(faltan(m), "día")}` : "Completo"}</small></span>
          </button>
        ))}
      </div>
      <p className="nota">Copiá el <a href={FUENTE_TURNOS} target="_blank" rel="noopener noreferrer">cronograma de Giofarma <Icono n="afuera" /></a>. {dias.some(Boolean) ? "Si completás con el orden de siempre, comparalo antes de guardar: a veces cambia." : "Con elegir la del día 1 ya se puede seguir el orden de siempre."}</p>
      {hayHuecos && tocado === null && <button type="button" className="btn btn-borde" onClick={() => { cambiar(completos); irALaBarra(); }}>Completar con el orden de siempre</button>}
      {pasados > 0 && (
        <details className="plegado">
          <summary>Ver {pasados === 1 ? "el día que ya pasó" : `los ${pasados} días que ya pasaron`}</summary>
          <ul className="dias-turno">{dias.slice(0, pasados).map((_, i) => renglon(i))}</ul>
        </details>
      )}
      <ul className="dias-turno">{dias.slice(pasados).map((_, i) => renglon(pasados + i))}</ul>
      <div ref={barra} className="guardar-turnos" role="status" tabIndex={-1}>
        {aviso && <p className={aviso.mal ? "error" : undefined}>{aviso.texto}</p>}
        {aviso?.descartado && <button type="button" className="btn btn-texto" onClick={() => { cambiar(aviso.descartado!); irALaBarra(); }}>Recuperarlos</button>}
        {cambiados > 0 && (
          <>
            {!aviso && <p>{plural(cambiados, "cambio")}</p>}
            <button type="button" className="btn btn-texto" disabled={guardando} onClick={() => { cambiar(null); setAviso({ texto: "Se descartaron los cambios.", descartado: dias }); irALaBarra(); }}>Descartar</button>
            <button type="button" className="btn btn-principal chico" disabled={guardando} onClick={() => void guardar()}>{guardando ? "Guardando…" : "Guardar"}</button>
          </>
        )}
      </div>
    </>
  );
}
