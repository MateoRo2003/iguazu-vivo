import { expect, test } from "vitest";
import { BARRIOS, barrioDe, centroDeBarrio } from "@/lib/barrios";
import { buscar } from "@/lib/buscar";

const primero = (t: string) => buscar(t).resultados[0];
const nombres = (t: string) => buscar(t).resultados.map((r) => r.nombre);

test("encuentra calles sin acentos, abreviadas y con faltas comunes", () => {
  expect(primero("quiroga").nombre).toBe("Horacio Quiroga"); // la más larga de las dos Quiroga
  for (const [t, n] of [
    ["hipolito irigoyen", "Avenida Hipólito Yrigoyen"], ["avda brasil", "Avenida Brasil"], ["calle guemes", "Martín Miguel de Güemes"],
    ["balvin", "Ricardo Balbín"], ["dr favaloro", "Doctor René Favaloro"], ["1 de mayo", "Primero de Mayo"], ["rn 12", "Ruta Nacional 12"], ["mision", "Avenida Misiones"],
  ])
    expect(nombres(t), t).toContain(n);
});

test("encuentra la esquina, en cualquier orden", () => {
  const r = primero("misiones y brasil");
  expect(r).toMatchObject({ tipo: "esquina", nombre: "Avenida Misiones y Avenida Brasil" });
  const alReves = primero("brasil esquina misiones");
  expect(alReves).toMatchObject({ tipo: "esquina", nombre: "Avenida Brasil y Avenida Misiones" });
  // Con la calle sola y la "y", salen sus esquinas
  expect(buscar("Avenida Brasil y ").resultados.every((x) => x.tipo === "esquina" && x.nombre.startsWith("Avenida Brasil y"))).toBe(true);
});

test("encuentra barrios, problemas y el puente", () => {
  expect(primero("villa alta")).toMatchObject({ tipo: "barrio" });
  expect(primero("2000")).toMatchObject({ tipo: "barrio", nombre: "2000 Hectáreas" });
  expect(primero("corte de luz")).toMatchObject({ tipo: "capa", capa: "luz" });
  expect(primero("mascotas")).toMatchObject({ tipo: "capa", capa: "mascotas" });
  expect(primero("aduana")).toMatchObject({ tipo: "puente" });
});

test("con altura lleva a la calle y lo dice; sin nada parecido, vacío", () => {
  expect(buscar("Avenida Brasil 450")).toMatchObject({ sinAltura: true, resultados: [{ nombre: "Avenida Brasil" }] });
  expect(buscar("9 de julio").sinAltura).toBe(false);
  for (const t of ["xqwz", "", " ", "y", "...", "/"]) expect(buscar(t).resultados.length, t).toBeLessThan(13);
  expect(buscar("xqwz").resultados).toEqual([]);
});

test("el centro de cada barrio cae adentro de ese barrio", () => {
  for (const b of BARRIOS) expect(barrioDe(centroDeBarrio(b)), b.nombre).toBeTruthy();
});
