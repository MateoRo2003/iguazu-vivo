// Lugares útiles, para sumar al mapa. Vienen de OpenStreetMap (© colaboradores, ODbL), bajados el 24/12/2026.
// Los que empiezan con "f-" son farmacias que ahí faltaban: están sobre su calle, según la dirección (ver turnos.ts).
// Sin negocios: solo salud, educación, seguridad, oficinas públicas, espacios comunes y paseos conocidos.

import datos from "@/datos/lugares-iguazu.json";
import { barrioDe } from "./barrios";
import type { Punto } from "./geo";
import type { NombreIcono } from "./iconos";

export const GRUPOS_LUGAR = {
  salud: { nombre: "Salud", icono: "salud" },
  farmacias: { nombre: "Farmacias", icono: "farmacia" },
  escuelas: { nombre: "Escuelas", icono: "escuela" },
  seguridad: { nombre: "Policía y bomberos", icono: "escudo" },
  publico: { nombre: "Muni y correo", icono: "oficina" },
  plazas: { nombre: "Plazas y canchas", icono: "plaza" },
  colectivos: { nombre: "Paradas de colectivo", icono: "colectivo" },
  paseos: { nombre: "Miradores y museos", icono: "mirador" },
} satisfies Record<string, { nombre: string; icono: NombreIcono }>;
export type GrupoLugar = keyof typeof GRUPOS_LUGAR;
export const LISTA_GRUPOS_LUGAR = Object.keys(GRUPOS_LUGAR) as GrupoLugar[];

export interface LugarUtil extends Punto {
  id: string;
  nombre: string;
  grupo: GrupoLugar;
  /** Qué es: "Centro de salud", "Jardín"… */
  que: string;
  /** Nombre completo, si es distinto del que usa la gente. */
  mas?: string;
  barrio: string | null;
}

export const LUGARES: LugarUtil[] = datos.map((l) => ({ ...l, grupo: l.grupo as GrupoLugar, barrio: barrioDe(l)?.id ?? null }));
const porId = new Map(LUGARES.map((l) => [l.id, l]));
export const lugarPorId = (id: string | null) => (id ? (porId.get(id) ?? null) : null);

/** Abre Google Maps con el recorrido hasta ahí, desde donde esté la persona. */
export const comoLlegar = ({ lat, lng }: Punto) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
