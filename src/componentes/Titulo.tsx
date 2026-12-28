import type { ReactNode } from "react";
import { Icono } from "./Icono";
import { Demo } from "./Marca";

/** Lo que se está mirando en el inicio, con la flecha para volver. En el teléfono, si arriba está el mapa, la flecha va sobre él. */
export const Titulo = ({ children, onVolver, derecha }: { children: ReactNode; onVolver(): void; derecha?: ReactNode }) => (
  <div className="titulo">
    <button type="button" className="volver" aria-label="Volver al mapa" onClick={onVolver}><Icono n="volver" /></button>
    <h2>{children}<Demo /></h2>
    {derecha}
  </div>
);
