// Lo que el buscador ofrece antes de escribir.

import { BARRIOS } from "./barrios";
import type { Resultado } from "./buscar";

export const CALLES_SUGERIDAS = [
  "Avenida Victoria Aguirre", "Avenida República Argentina", "Avenida Misiones", "Avenida Brasil", "Avenida Hipólito Yrigoyen", "Avenida Libertad", "Ruta Nacional 12",
];
export const BARRIOS_SUGERIDOS = ["centro", "villa-alta", "1-de-mayo", "las-orquideas", "600-hectareas", "2000-hectareas"].flatMap((id) => BARRIOS.filter((b) => b.id === id));

export const MAX_RECIENTES = 4;
const clave = (r: Resultado) => `${r.tipo}|${r.nombre}`;

/** Lo último va primero y no se repite. */
export const conReciente = (antes: Resultado[], r: Resultado) => [r, ...antes.filter((x) => clave(x) !== clave(r))].slice(0, MAX_RECIENTES);

// Queda solo en el navegador de cada persona
const GUARDADO = "iguazu-buscado";
export function leerRecientes(): Resultado[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(GUARDADO) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => x?.tipo && x.nombre).slice(0, MAX_RECIENTES) : [];
  } catch {
    return [];
  }
}
export function guardarRecientes(rs: Resultado[]) {
  try {
    if (rs.length) localStorage.setItem(GUARDADO, JSON.stringify(rs));
    else localStorage.removeItem(GUARDADO);
  } catch {}
}
