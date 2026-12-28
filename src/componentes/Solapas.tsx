"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { NombreIcono } from "@/lib/iconos";
import { Icono } from "./Icono";

export interface Solapa {
  clave: string;
  texto: string;
  icono?: NombreIcono;
  /** Sin esto es un botón y avisa con `onElegir`. */
  href?: string;
}

/** Elegir una entre varias, en una cinta que se corre para el costado. Con íconos o solo con texto. */
export function Solapas({ items, actual, etiqueta, onElegir }: { items: Solapa[]; actual: string; etiqueta: string; onElegir?(clave: string): void }) {
  const cinta = useRef<HTMLDivElement>(null);
  const [mas, setMas] = useState({ antes: false, despues: false });

  useEffect(() => {
    const c = cinta.current!;
    const medir = () => {
      const antes = c.scrollLeft > 4;
      const despues = c.scrollLeft + c.clientWidth < c.scrollWidth - 4;
      setMas((v) => (v.antes === antes && v.despues === despues ? v : { antes, despues }));
    };
    const ro = new ResizeObserver(medir);
    ro.observe(c);
    c.addEventListener("scroll", medir, { passive: true });
    return () => {
      ro.disconnect();
      c.removeEventListener("scroll", medir);
    };
  }, []);

  // La elegida queda a la vista. Se corre la cinta y no la página, como haría scrollIntoView
  useEffect(() => {
    const c = cinta.current!;
    const e = c.querySelector<HTMLElement>('[aria-current], [aria-pressed="true"]');
    if (e && (e.offsetLeft < c.scrollLeft || e.offsetLeft + e.offsetWidth > c.scrollLeft + c.clientWidth)) c.scrollTo({ left: e.offsetLeft - (c.clientWidth - e.offsetWidth) / 2 });
  }, [actual]);

  const correr = (lado: 1 | -1) => cinta.current!.scrollBy({ left: lado * cinta.current!.clientWidth * 0.7, behavior: "smooth" });
  // Para el teclado no hacen falta: al pasar por cada solapa, la cinta se corre sola
  const flecha = (cual: "antes" | "despues") =>
    mas[cual] && <button type="button" className={`solapas-flecha ${cual}`} tabIndex={-1} aria-hidden="true" onClick={() => correr(cual === "antes" ? -1 : 1)}><Icono n={cual === "antes" ? "izquierda" : "derecha"} /></button>;

  return (
    <div className={`solapas ${items.some((x) => x.icono) ? "" : "de-texto"}`} role={onElegir ? "group" : "navigation"} aria-label={etiqueta}>
      {flecha("antes")}
      <div className="solapas-cinta" ref={cinta}>
        {items.map(({ clave, texto, icono, href }) => {
          const adentro = <>{icono && <Icono n={icono} />}<span>{texto}</span></>;
          return href
            ? <Link key={clave} className="solapa" href={href} replace scroll={false} aria-current={clave === actual ? "page" : undefined}>{adentro}</Link>
            : <button key={clave} type="button" className="solapa" aria-pressed={clave === actual} onClick={() => onElegir?.(clave)}>{adentro}</button>;
        })}
      </div>
      {flecha("despues")}
    </div>
  );
}
