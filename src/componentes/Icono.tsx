import { dibujo, type NombreIcono } from "@/lib/iconos";

/** Siempre decorativo: el texto o el aria-label van en el botón. */
export const Icono = ({ n }: { n: NombreIcono }) => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: dibujo(n) }} />
);
