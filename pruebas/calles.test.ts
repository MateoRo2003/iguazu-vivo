import { expect, test } from "vitest";
import datos from "@/datos/calles-iguazu.json";
import { cuadraDe, enIguazu, lugarDe, nombreCuadra } from "@/lib/calles";
import { distancia } from "@/lib/geo";

const ADUANA = { lat: -25.60006, lng: -54.56186 };

test("la zona incluye la ciudad, el puente y la aduana, pero no Foz", () => {
  expect(enIguazu({ lat: -25.5976, lng: -54.5736 })).toBe(true);
  expect(enIguazu(ADUANA)).toBe(true);
  expect(enIguazu({ lat: -25.5448, lng: -54.5851 })).toBe(false);
});

test("toda calle tiene su cuadra: corta, continua y sobre la calle tocada", () => {
  let conDosCruces = 0;
  for (const [nombre, c] of datos.calles as [string | null, number[]][]) {
    const i = 2 * Math.floor(c.length / 4 - 0.5);
    const p = { lat: (c[i] + c[i + 2]) / 2, lng: (c[i + 1] + c[i + 3]) / 2 };
    const q = cuadraDe(p);
    expect(q, String(nombre)).not.toBeNull();
    expect(distancia(q!.punto, p)).toBeLessThan(3);
    expect(q!.puntos.length).toBeGreaterThan(2);
    if (q!.calle) expect(q!.entre).not.toContain(q!.calle);
    if (q!.entre.length === 2) conDosCruces++;
  }
  expect(conDosCruces).toBeGreaterThan(200);
});

test("nombra la esquina, la cuadra o nada", () => {
  const [lat, lng, n] = (datos.esquinas as [number, number, string[]][]).find((e) => e[2].length === 2)!;
  expect(lugarDe({ lat, lng })).toBe(`${n[0]} y ${n[1]}`);
  expect(cuadraDe({ lat: -25.66, lng: -54.52 }, 1)).toBeNull();
  const base = { puntos: [], punto: { lat, lng } };
  expect(nombreCuadra({ ...base, calle: "Brasil", entre: ["Moreno", "Bompland"] })).toBe("Brasil, entre Moreno y Bompland");
  expect(nombreCuadra({ ...base, calle: null, entre: [] })).toBeNull();
});
