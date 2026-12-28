import { Icono } from "./Icono";

/** La primera vez, sobre el mapa: chica y sin tapar nada, que se entre a mirar. */
export const Pista = ({ onCerrar }: { onCerrar(): void }) => (
  <div className="pista" role="note">
    <p>Lo que ves lo avisan los vecinos. Para sumar algo, tocá la calle.</p>
    <button type="button" aria-label="Cerrar" onClick={onCerrar}><Icono n="cerrar" /></button>
  </div>
);
