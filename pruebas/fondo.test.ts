import { beforeAll, describe, expect, it } from "vitest";
import { abrir, cargarCalles, encadenar, lugaresPara, medir, proyectar, rotular } from "../src/componentes/fondo";

const ctx = { font: "", measureText: (t: string) => ({ width: t.length * 6.2 }) as TextMetrics };
beforeAll(cargarCalles);

describe("cuentas del fondo", () => {
  it("proyecta como los mapas de siempre", () => {
    const [x, y] = proyectar(0, 0);
    expect(x).toBeCloseTo(128, 6);
    expect(y).toBeCloseTo(128, 6);
    // Contra la fórmula que publica OpenStreetMap para sus cuadros
    const [lat, lng] = [-25.606, -54.5712];
    const [a, b] = proyectar(lat, lng).map((n) => n / 256);
    expect(a).toBeCloseTo((lng + 180) / 360, 9);
    expect(b).toBeCloseTo((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2, 9);
  });
  it("lee los puntos guardados como diferencias", () => {
    expect(abrir([-2560000, -5457000, 100, -50])).toEqual([[-25.6, -54.57], [-25.599, -54.5705]]);
  });
  it("une los tramos de una calle, vengan para el lado que vengan", () => {
    expect(encadenar([[0, 0, 0, 1], [0, 2, 0, 1], [0, 2, 0, 3]]).map((l) => l.length / 2)).toEqual([4]);
    expect(encadenar([[0, 0, 0, 1], [5, 5, 5, 6]])).toHaveLength(2);
  });
});

describe("nombres en el mapa", () => {
  it("entra solo donde la calle es larga y casi derecha", () => {
    const derecha = medir(new Float64Array([0, 0, 100, 0]));
    expect(lugaresPara(derecha, 1, 60)[0]).toMatchObject({ x: 50, y: 0, giro: 0 });
    expect(lugaresPara(derecha, 1, 140)).toEqual([]);
    expect(lugaresPara(medir(new Float64Array([0, 0, 40, 0, 40, 40])), 1, 70)).toEqual([]);
  });
  it("se lee de izquierda a derecha aunque la calle esté dibujada al revés", () => {
    for (const o of lugaresPara(medir(new Float64Array([100, 0, 0, 10])), 1, 60)) expect(Math.abs(o.giro)).toBeLessThanOrEqual(Math.PI / 2 + 0.02);
  });
  it("de lejos el río, después las avenidas y de cerca todas las calles", () => {
    const nombres = (z: number) => new Set(rotular(z, ctx, "a", []).map((r) => r.texto));
    expect(nombres(13.5)).toContain("Río Iguazú");
    expect(nombres(13.5)).not.toContain("Av. Victoria Aguirre");
    expect(nombres(15)).toContain("Av. Victoria Aguirre");
    expect(nombres(15)).not.toContain("Bompland");
    expect(nombres(16.5)).toContain("Bompland");
  });
  it("no se tapan entre ellos ni con una marca", () => {
    const zoom = 15.2;
    const libre = rotular(zoom, ctx, "b", []);
    const barrio = libre.find((r) => r.clase === "barrio")!;
    for (const r of libre) if (r !== barrio) expect(Math.hypot(r.x - barrio.x, r.y - barrio.y)).toBeGreaterThan(15);
    const [lat, lng] = [-25.609, -54.577];
    const [x, y] = proyectar(lat, lng).map((n) => n * 2 ** zoom);
    for (const r of rotular(zoom, ctx, "b", [{ lat, lng, r: 20 }])) expect(Math.max(Math.abs(r.x - x), Math.abs(r.y - y))).toBeGreaterThan(20);
  });
});
