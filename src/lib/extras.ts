// Lo que se suma al mapa para mirar. A diferencia de los filtros, no esconde nada.

import type { NombreIcono } from "./iconos";
import { GRUPOS_LUGAR, LISTA_GRUPOS_LUGAR, type GrupoLugar } from "./lugares";

export type Extra = "barrios" | "transito" | GrupoLugar;

/** Clave pública de TomTom. Sin ella no hay capa de tránsito y se ofrece el mapa de Google. */
export const CLAVE_TRANSITO = process.env.NEXT_PUBLIC_TOMTOM_KEY || null;
export const TRANSITO_GOOGLE = "https://www.google.com/maps/@?api=1&map_action=map&center=-25.606,-54.5712&zoom=14&layer=traffic";

export const EXTRAS: Extra[] = ["barrios", "transito", ...LISTA_GRUPOS_LUGAR];
export const nombreExtra = (e: Extra) => (e === "barrios" ? "Barrios" : e === "transito" ? "Tránsito" : GRUPOS_LUGAR[e].nombre);
export const iconoExtra = (e: Extra): NombreIcono => (e === "barrios" ? "mapa" : e === "transito" ? "auto" : GRUPOS_LUGAR[e].icono);
export const conExtra = (xs: Extra[], e: Extra) => (xs.includes(e) ? xs.filter((x) => x !== e) : [...xs, e]);
