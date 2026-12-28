import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { Cabecera } from "./Cabecera";

/**
 * Un texto largo, a un ancho cómodo para leer. El índice sale de los <h2 id="…"> que tenga:
 * va al costado, o plegado arriba si no entra.
 */
export function Lectura({ titulo, volver, children }: { titulo: string; volver: string; children: ReactNode }) {
  const partes = Children.toArray(children).filter((c): c is ReactElement<{ id: string; children: ReactNode }> => isValidElement(c) && c.type === "h2");
  const indice = <ul>{partes.map(({ props: p }) => <li key={p.id}><a href={`#${p.id}`}>{p.children}</a></li>)}</ul>;
  return (
    <div className="columna ancha lectura">
      <Cabecera titulo={titulo} volver={volver} />
      <details className="plegado solo-movil"><summary>En esta página</summary>{indice}</details>
      <article className="texto">{children}</article>
      <nav className="solo-ancho" aria-labelledby="en-esta-pagina"><h2 id="en-esta-pagina">En esta página</h2>{indice}</nav>
    </div>
  );
}
