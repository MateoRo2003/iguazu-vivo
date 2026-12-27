// Junta las marcas del mapa que se taparían entre sí.

/** De a grupos: cada marca va con la primera que tenga a menos de `radio` píxeles. Con una sola, queda suelta. */
export function agrupar<T extends { x: number; y: number }>(marcas: T[], radio: number): T[][] {
  const grupos: T[][] = [];
  for (const m of marcas) {
    const g = grupos.find(([a]) => Math.hypot(a.x - m.x, a.y - m.y) < radio);
    if (g) g.push(m);
    else grupos.push([m]);
  }
  return grupos;
}
