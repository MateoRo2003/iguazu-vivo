import Link from "next/link";
import type { ReactNode } from "react";
import type { NombreIcono } from "@/lib/iconos";
import { Icono } from "./Icono";

/**
 * Un renglón de cualquier lista. Con `href` o `onClick` se toca; sin ninguno, solo informa.
 * `clase` es el tipo de aviso o el tema: le da color al ícono. `valor` va a la derecha, en lugar de la flecha.
 */
export function Renglon({ icono, clase, titulo, detalle, valor, href, onClick, children }: {
  icono?: NombreIcono; clase?: string; titulo: ReactNode; detalle?: ReactNode; valor?: ReactNode; href?: string; onClick?(): void;
  /** Una miniatura u otra cosa, entre el texto y el valor. */
  children?: ReactNode;
}) {
  const adentro = (
    <>
      {icono && <span className={`renglon-ico ${clase ?? ""}`}><Icono n={icono} /></span>}
      <span className="renglon-texto"><strong>{titulo}</strong>{detalle && <small>{detalle}</small>}</span>
      {children}
      {valor !== undefined ? <span className="renglon-valor">{valor}</span> : (href || onClick) && <span className="renglon-flecha"><Icono n="derecha" /></span>}
    </>
  );
  const afuera = href?.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" };
  return (
    <li>
      {href?.startsWith("/") ? <Link className="renglon" href={href}>{adentro}</Link>
        : href ? <a className="renglon" href={href} {...afuera}>{adentro}</a>
        : onClick ? <button type="button" className="renglon" onClick={onClick}>{adentro}</button>
        : <div className="renglon">{adentro}</div>}
    </li>
  );
}

export const Grupo = ({ titulo, children }: { titulo?: string; children: ReactNode }) => (
  <section className="grupo">
    {titulo && <h2>{titulo}</h2>}
    <ul className="renglones">{children}</ul>
  </section>
);

/** La forma de una lista, mientras llega. */
export const RenglonesCargando = ({ n = 5 }: { n?: number }) => (
  <div role="status">
    <span className="oculto">Cargando…</span>
    <ul className="renglones" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <li key={i}>
          <div className="renglon">
            <span className="renglon-ico"><i className="hueso" style={{ width: 24, height: 24, borderRadius: 12 }} /></span>
            <span className="renglon-texto" style={{ gap: 8 }}>
              <i className="hueso" style={{ width: `${55 + ((i * 17) % 35)}%` }} />
              <i className="hueso" style={{ width: `${30 + ((i * 11) % 25)}%`, height: ".8em" }} />
            </span>
          </div>
        </li>
      ))}
    </ul>
  </div>
);
