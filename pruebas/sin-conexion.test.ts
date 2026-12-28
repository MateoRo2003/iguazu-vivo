import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { DE_BASE, deTurno, FARMACIAS, hastaCuando, llamarA, SIEMPRE_ABIERTA, type Farmacia, type Meses } from "@/lib/turnos";

// La página sin conexión no puede usar el resto del código: lleva su copia de las farmacias y de la cuenta.
// Si quedan distintas, manda a la gente a otra dirección
const html = readFileSync("public/sin-conexion.html", "utf8");
const farmacias = html.match(/id="farmacias">([\s\S]*?)<\/script>/)![1];
const codigo = html.match(/<script>([\s\S]*?)<\/script>/)![1];

/** Lo que muestra a una hora, con lo que haya guardado en el teléfono. */
function abrir(ahora: number, guardado: string | null) {
  const partes: Record<string, { textContent: string; hidden: boolean; href?: string }> = {};
  const document = { getElementById: (id: string) => (partes[id] ??= { textContent: id === "farmacias" ? farmacias : "", hidden: true }) };
  const Reloj = class extends Date { static now = () => ahora; };
  new Function("document", "localStorage", "addEventListener", "Date", codigo)(document, { getItem: () => guardado }, () => {}, Reloj);
  const { turno, nombre, direccion, hasta, llamar } = partes;
  return turno && !turno.hidden ? { nombre: nombre.textContent, direccion: direccion.textContent, hasta: hasta.textContent, tel: llamar && !llamar.hidden ? llamar.href : null } : null;
}

it("tiene las mismas farmacias", () => {
  expect(JSON.parse(farmacias)).toEqual(Object.fromEntries(Object.entries<Farmacia>(FARMACIAS).map(([id, f]) => [id, [f.nombre, f.direccion, ...(f.tel ? [f.tel] : [])]])));
  for (const dato of [SIEMPRE_ABIERTA.nombre, SIEMPRE_ABIERTA.direccion, SIEMPRE_ABIERTA.tel!, llamarA(SIEMPRE_ABIERTA.tel!)]) expect(html).toContain(dato);
});

it("a toda hora dice la misma que la app", () => {
  const meses: Meses = { ...DE_BASE, "2027-01": ["giofarma-1", null, "macro-3"] };
  let vistas = 0;
  for (let t = Date.parse("2026-12-01T08:30:00-03:00"); t < Date.parse("2027-01-06T00:00:00-03:00"); t += 3_600_000) {
    const { hoy } = deTurno(meses, t);
    const f: Farmacia | null = hoy && FARMACIAS[hoy.farmacia];
    expect(abrir(t, JSON.stringify(meses)), new Date(t).toISOString()).toEqual(f && { nombre: f.nombre, direccion: f.direccion, hasta: hastaCuando(hoy!, t), tel: f.tel ? llamarA(f.tel) : null });
    if (f) vistas++;
  }
  expect(vistas).toBeGreaterThan(700);
});

it("si no hay nada guardado, o está roto, queda solo la de 24 horas", () => {
  for (const x of [null, "{{no es json", "{}", '{"2026-12":[]}']) expect(abrir(Date.parse("2026-12-26T22:00:00-03:00"), x)).toBeNull();
});
