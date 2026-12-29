// Las marcas del mapa: cuál va con ícono y cuál queda en punto, para que no se tapen.

/** Píxeles del medio al borde: de un ícono y de un punto. */
export const ICONO = 20, PUNTO = 7;

export interface Marca {
  x: number;
  y: number;
  /** Cuanto más, antes elige lugar. */
  peso: number;
  /** Merece ícono, si entra. */
  icono: boolean;
  /** Del medio al borde, si el ícono no es el de un aviso. De estos entran todos los que no se tapen. */
  r?: number;
}
export interface Puesta {
  icono: boolean;
  /** Cuánto se corre para no quedar tapada. */
  dx: number;
  dy: number;
}

/**
 * Los que más pesan van con ícono, a `aire` píxeles uno de otro o más. Los demás son puntos, y el que quedaría tapado sale
 * para el costado. `fijas` son cosas que ya están puestas y no se corren, como el cartel de la Aduana.
 */
export function acomodar(marcas: Marca[], aire: number, fijas: { x: number; y: number; r: number }[] = []): Puesta[] {
  const orden = marcas.map((_, i) => i).sort((a, b) => marcas[b].peso - marcas[a].peso);
  const r: Puesta[] = [];
  const puestas = [...fijas], iconos: Marca[] = [];
  const libre = (x: number, y: number, radio: number) => puestas.every((p) => Math.hypot(p.x - x, p.y - y) >= p.r + radio);
  for (const i of orden) {
    const m = marcas[i];
    if (!m.icono || !libre(m.x, m.y, m.r ?? ICONO) || (!m.r && iconos.some((p) => Math.hypot(p.x - m.x, p.y - m.y) < aire))) continue;
    r[i] = { icono: true, dx: 0, dy: 0 };
    if (!m.r) iconos.push(m);
    puestas.push({ x: m.x, y: m.y, r: m.r ?? ICONO });
  }
  for (const i of orden) {
    if (r[i]) continue;
    const { x, y } = marcas[i];
    // Sale para el lado en que ya estaba. Con dos en el mismo lugar, cualquiera sirve
    const tapa = puestas.find((p) => Math.hypot(p.x - x, p.y - y) < p.r + PUNTO);
    const rumbo = tapa && (tapa.x !== x || tapa.y !== y) ? Math.atan2(y - tapa.y, x - tapa.x) : Math.PI / 4;
    let lugar = { dx: 0, dy: 0 };
    buscar: for (let lejos = 0; lejos <= 60; lejos += 4)
      for (let giro = 0; giro < (lejos ? 12 : 1); giro++) {
        const a = rumbo + ((giro % 2 ? 1 : -1) * Math.ceil(giro / 2) * Math.PI) / 6;
        const [dx, dy] = [Math.cos(a) * lejos, Math.sin(a) * lejos];
        if (!libre(x + dx, y + dy, PUNTO)) continue;
        lugar = { dx: Math.round(dx), dy: Math.round(dy) };
        break buscar;
      }
    r[i] = { icono: false, ...lugar };
    puestas.push({ x: x + lugar.dx, y: y + lugar.dy, r: PUNTO });
  }
  return r;
}
