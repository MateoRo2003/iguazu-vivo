// El reclamo que hace una persona desde la página: qué se puede reclamar, a quién va y cómo se escribe.
// Correos tomados de iguazu.gob.ar/contacto e imas.misiones.gob.ar el 24/12/2026.

import { entidad, entidadDe, type IdEntidad } from "./entidades";
import type { NombreIcono } from "./iconos";
import { mostrar } from "./telefono";
import { LISTA_TIPOS, TIPOS, type TipoReporte } from "./tipos";

const MUNI = {
  obras: { area: "Obras y Servicios Públicos", correo: "obrasyserviciospublicos@iguazu.gob.ar" },
  transito: { area: "Dirección de Tránsito", correo: "transito@iguazu.gob.ar" },
  ambiente: { area: "Dirección de Medio Ambiente", correo: "medioambiente@iguazu.gob.ar" },
  higiene: { area: "Dirección de Seguridad e Higiene", correo: "higieneyseguridad@iguazu.gob.ar" },
  mesa: { area: "Mesa de Entrada", correo: "mesaentrada@iguazu.gob.ar" },
};

/** Lo que no se marca en el mapa pero igual se puede reclamar. */
const OTROS = {
  ambiente: { nombre: "Quema o basural", icono: "arbol", ...MUNI.ambiente },
  higiene: { nombre: "Suciedad en un local o terreno", icono: "basura", ...MUNI.higiene },
  otro: { nombre: "Otro problema", icono: "pregunta", ...MUNI.mesa },
} satisfies Record<string, { nombre: string; icono: NombreIcono; area: string; correo: string }>;

export type Asunto = TipoReporte | keyof typeof OTROS;

export interface Destino {
  nombre: string;
  icono: NombreIcono;
  entidad: IdEntidad;
  area?: string;
  /** Sin correo se manda por WhatsApp. */
  correo?: string;
}

function delMapa(t: TipoReporte): Destino | null {
  const id = entidadDe(t);
  if (!id) return null;
  const { nombre, icono } = TIPOS[t];
  if (id === "municipalidad") return { nombre, icono, entidad: id, ...(t === "semaforo" ? MUNI.transito : MUNI.obras) };
  return { nombre, icono, entidad: id, ...(id === "imas" && { area: "oficina de Puerto Iguazú", correo: "imas.secretariageneral@gmail.com" }) };
}

export const ASUNTOS = new Map<string, Destino>([
  ...LISTA_TIPOS.flatMap((t): [string, Destino][] => {
    const d = delMapa(t);
    return d ? [[t, d]] : [];
  }),
  ...Object.entries(OTROS).map(([k, d]): [string, Destino] => [k, { ...d, entidad: "municipalidad" }]),
]);
export const LISTA_ASUNTOS = [...ASUNTOS.keys()] as [Asunto, ...Asunto[]];

/** "a la Municipalidad (Obras y Servicios Públicos)" */
export const aQuien = (d: Destino) => `${entidad(d.entidad).a}${d.area ? ` (${d.area})` : ""}`;

export const LARGO_RECLAMO = { donde: 120, detalle: 1000, nombre: 80, correo: 120, telefono: 30, cliente: 30 };

export interface Reclamo {
  asunto: Asunto;
  donde: string;
  detalle: string;
  nombre: string;
  correo?: string;
  /** Ya normalizado. */
  telefono?: string;
  /** Número de cliente que figura en la factura. */
  cliente?: string;
  punto?: { lat: number; lng: number };
}

export const enMapa = ({ lat, lng }: { lat: number; lng: number }) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;

/** `numero` va solo si lo manda la página. Si no, lo manda la persona desde su correo o su WhatsApp. */
export function escribirReclamo(r: Reclamo, numero?: string): { asunto: string; texto: string } {
  const { nombre } = ASUNTOS.get(r.asunto)!;
  const dato = (que: string, valor?: string) => (valor ? [`${que}: ${valor}`] : []);
  return {
    asunto: `Reclamo${numero ? ` ${numero}` : ""}: ${nombre} en ${r.donde}`,
    texto: [
      "Buenas, quiero hacer un reclamo.",
      "",
      `Problema: ${nombre}`,
      `Dónde: ${r.donde}, Puerto Iguazú`,
      ...dato("En el mapa", r.punto && enMapa(r.punto)),
      ...dato("Número de cliente", r.cliente),
      "",
      r.detalle,
      "",
      `Nombre: ${r.nombre}`,
      ...dato("Correo", r.correo),
      ...dato("Teléfono", r.telefono && mostrar(r.telefono)),
      ...(numero
        ? [
            "",
            "--",
            `Este reclamo lo escribió un vecino en Iguazú Vivo, una página gratuita y no oficial. ${numero} es la referencia de la página, no un número de expediente.`,
            "Los datos de contacto los puso esa persona y la página no los verificó. Si responden este correo, le llega directamente.",
          ]
        : []),
    ].join("\n"),
  };
}
