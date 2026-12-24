import datos from "@/datos/barrios-iguazu.json";
import { dentro, type Punto } from "./geo";

export interface Barrio {
  id: string;
  nombre: string;
  /** Contorno en [lng, lat]. */
  borde: number[][];
}

export const BARRIOS: Barrio[] = datos.features.map((f) => ({
  id: f.id,
  nombre: f.properties.nombre,
  borde: f.geometry.coordinates[0],
}));

const porId = new Map(BARRIOS.map((b) => [b.id, b]));
export const barrioPorId = (id: string | null) => (id ? (porId.get(id) ?? null) : null);

/** "Barrio Obrero", pero "Zona de Granjas" y "600 Hectáreas" van solos. */
export const conBarrio = ({ nombre }: Barrio) => (/^(Zona|Comunidad|\d+ Hect)/.test(nombre) ? nombre : `Barrio ${nombre}`);

/** Un punto adentro del barrio, lo más al medio posible. */
export function centroDeBarrio({ borde }: Barrio): Punto {
  let area = 0, x = 0, y = 0;
  const [x0, y0] = borde[0]; // cuentas cerca de cero: con las coordenadas enteras se pierde precisión
  for (let i = 0; i < borde.length; i++) {
    const [x1, y1] = [borde[i][0] - x0, borde[i][1] - y0];
    const [x2, y2] = [borde[(i + 1) % borde.length][0] - x0, borde[(i + 1) % borde.length][1] - y0];
    const c = x1 * y2 - x2 * y1;
    area += c;
    x += (x1 + x2) * c;
    y += (y1 + y2) * c;
  }
  const centro = { lat: y0 + y / (3 * area), lng: x0 + x / (3 * area) };
  if (dentro(centro, borde)) return centro;
  // Barrio con forma de L: el vértice más cercano al centro
  const [lng, lat] = [...borde].sort((a, b) => Math.hypot(a[0] - centro.lng, a[1] - centro.lat) - Math.hypot(b[0] - centro.lng, b[1] - centro.lat))[0];
  return { lat, lng };
}

/** El orden del archivo importa: los barrios van antes que las zonas grandes, y gana el primero. */
export const barrioDe = (p: Punto) => BARRIOS.find((b) => dentro(p, b.borde)) ?? null;
