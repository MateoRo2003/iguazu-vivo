"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { buscar, Resultado } from "@/lib/buscar";
import { iconoCapa } from "@/lib/filtros";
import type { NombreIcono } from "@/lib/iconos";
import { GRUPOS_LUGAR, lugarPorId } from "@/lib/lugares";
import { Icono } from "./Icono";
import { Demo } from "./Marca";
import { Renglon } from "./Menu";

const ICONOS: Record<Exclude<Resultado["tipo"], "capa">, NombreIcono> = { calle: "calle", esquina: "lugar", barrio: "mapa", sitio: "lugar", puente: "puente", turno: "farmacia" };

export const iconoDe = (r: Resultado): NombreIcono =>
  r.tipo === "capa" ? iconoCapa(r.capa) : r.tipo === "sitio" ? GRUPOS_LUGAR[lugarPorId(r.id)?.grupo ?? "publico"].icono : ICONOS[r.tipo];

/** Campo con resultados mientras se escribe. Lo usan el mapa y el formulario del foro. */
export function Buscador({ etiqueta, solo, enfocar, antes, children, onElegir }: {
  etiqueta: string;
  /** Qué clase de resultados mostrar. Sin esto, todos. */
  solo?: Resultado["tipo"][];
  enfocar?: boolean;
  /** Al lado del campo: la flecha para volver, si ocupa toda la pantalla. */
  antes?: React.ReactNode;
  /** Lo que se ve mientras no se escribió nada. */
  children?: React.ReactNode;
  /** Si devuelve un texto, se sigue buscando con eso. */
  onElegir(r: Resultado): string | void;
}) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState("");
  const [motor, setMotor] = useState<{ buscar: typeof buscar } | "falló" | null>(null);
  useEffect(() => void import("@/lib/buscar").then(setMotor, () => setMotor("falló")), []);
  useEffect(() => {
    if (enfocar) campo.current?.focus();
  }, [enfocar]);

  const pide = texto.trim().length > 1;
  const { resultados, sinAltura } = useMemo(() => {
    const r = pide && motor && motor !== "falló" ? motor.buscar(texto) : { resultados: [], sinAltura: false };
    return solo ? { ...r, resultados: r.resultados.filter((x) => solo.includes(x.tipo)) } : r;
  }, [texto, pide, motor, solo]);

  function elegir(r: Resultado) {
    const sigue = onElegir(r);
    if (typeof sigue !== "string") return;
    setTexto(sigue);
    campo.current?.focus();
  }

  return (
    <div className="busqueda">
      <label htmlFor={id} className="oculto">{etiqueta}</label>
      <div className="busqueda-campo">
        {antes ?? <Icono n="buscar" />}
        <input
          ref={campo} id={id} type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={80}
          placeholder={etiqueta} value={texto} onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault(); // en el foro está adentro de un formulario
            if (resultados[0]) elegir(resultados[0]);
          }}
        />
        {antes && <Demo />}
      </div>
      <p className="oculto" role="status">{pide && motor ? `${resultados.length} resultados` : ""}</p>
      {motor === "falló" && <p className="error">No se pudieron cargar las calles. Revisá la conexión y volvé a entrar.</p>}
      {sinAltura && resultados.length > 0 && <p className="nota">El mapa no tiene numeración. Elegí la calle y después la esquina más cercana.</p>}
      {resultados.length > 0 && (
        <ul className="renglones">
          {resultados.map((r) => (
            <Renglon
              key={`${r.tipo}|${r.nombre}|${r.detalle}|${r.tipo === "esquina" ? r.punto.lat : ""}`} icono={iconoDe(r)}
              clase={r.tipo === "turno" ? "de-turno" : ""} titulo={r.nombre} detalle={r.detalle} valor="" onClick={() => elegir(r)}
            />
          ))}
        </ul>
      )}
      {pide && motor && motor !== "falló" && !resultados.length && (
        <p className="vacio">No encontramos “{texto.trim()}”. Probá con otra calle cercana{solo ? "" : ", el barrio, o tocá el lugar en el mapa"}.</p>
      )}
      {!pide && children}
    </div>
  );
}
