// Cuentas geográficas simples. A la escala del pueblo alcanza con un plano.

export type Punto = { lat: number; lng: number };
type Anillo = readonly (readonly number[])[]; // [lng, lat], como en GeoJSON

export const M_LAT = 110_900;
export const M_LNG = 111_320 * Math.cos((25.61 * Math.PI) / 180);

export const distancia = (a: Punto, b: Punto) => Math.hypot((a.lat - b.lat) * M_LAT, (a.lng - b.lng) * M_LNG);

export function dentro({ lat, lng }: Punto, anillo: Anillo): boolean {
  let si = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [x1, y1] = anillo[i];
    const [x2, y2] = anillo[j];
    if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) si = !si;
  }
  return si;
}

/** El punto del segmento a-b más cercano a `p`, y a cuántos metros queda. */
export function acercar(p: Punto, a: Punto, b: Punto): { punto: Punto; metros: number } {
  const dx = (b.lng - a.lng) * M_LNG;
  const dy = (b.lat - a.lat) * M_LAT;
  const px = (p.lng - a.lng) * M_LNG;
  const py = (p.lat - a.lat) * M_LAT;
  const largo = dx * dx + dy * dy;
  const t = largo ? Math.min(1, Math.max(0, (px * dx + py * dy) / largo)) : 0;
  return {
    punto: { lat: a.lat + t * (b.lat - a.lat), lng: a.lng + t * (b.lng - a.lng) },
    metros: Math.hypot(px - t * dx, py - t * dy),
  };
}
