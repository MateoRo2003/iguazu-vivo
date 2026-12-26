import Link from "next/link";
import type { ReactNode } from "react";
import type { NombreIcono } from "@/lib/iconos";
import { Icono } from "./Icono";

/** Un renglón del menú. Con `href` o `onClick` se toca; sin ninguno, solo informa. */
export function Renglon({ icono, titulo, detalle, href, onClick }: { icono: NombreIcono; titulo: string; detalle?: string; href?: string; onClick?(): void }) {
  const adentro = (
    <>
      <Icono n={icono} />
      <span><strong>{titulo}</strong>{detalle && <small>{detalle}</small>}</span>
      {(href || onClick) && <Icono n="derecha" />}
    </>
  );
  return <li>{href ? <Link href={href}>{adentro}</Link> : onClick ? <button onClick={onClick}>{adentro}</button> : <div>{adentro}</div>}</li>;
}

export const Grupo = ({ titulo, children }: { titulo?: string; children: ReactNode }) => (
  <section className="grupo">
    {titulo && <h2>{titulo}</h2>}
    <ul>{children}</ul>
  </section>
);
