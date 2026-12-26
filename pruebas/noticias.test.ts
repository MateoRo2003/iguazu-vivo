import { beforeEach, describe, expect, it } from "vitest";
import { memoria, type Almacen } from "../src/lib/almacen";
import { actualizar, CANALES, esconder, escondidas, juntar, leerCanal, mostrarDeNuevo, noticias, sirve, temaDe, type Nota } from "../src/lib/noticias";
import { DIA, HORA, MIN } from "../src/lib/tipos";
import { porMedio, type Medio } from "../src/lib/titulares";

const T = Date.parse("2026-12-26T20:00:00Z");
const nota = (titulo: string, medio: Medio = "voz", categorias: string[] = [], fecha = T - HORA): Nota => ({ id: `${medio}-${titulo}`, medio, titulo, link: "https://x", fecha, categorias });
const item = (titulo: string, link: string, fecha = T - HORA, cat = "Locales") =>
  `<item><title>${titulo}</title><link>${link}</link><pubDate>${new Date(fecha).toUTCString()}</pubDate><category><![CDATA[${cat}]]></category><description><![CDATA[No se guarda]]></description></item>`;
const canal = (...i: string[]) => `<rss><channel><title>Medio</title>${i.join("")}</channel></rss>`;
const VOZ = "https://lavozdecataratas.com/";
const admin = { id: "a", admin: true } as never;
const vecino = { id: "b", admin: false } as never;

describe("leer el canal", () => {
  it("saca titular, link, hora y categorías, y nada más", () => {
    const [n] = leerCanal(canal(item("Calor &#8220;fuerte&#8221; &amp; tormentas", `${VOZ}nota/?a=1&#038;b=2`)), "voz", T);
    expect(n).toMatchObject({ medio: "voz", titulo: "Calor “fuerte” & tormentas", link: `${VOZ}nota/?a=1&b=2`, fecha: T - HORA, categorias: ["Locales"] });
    expect(JSON.stringify(n)).not.toContain("No se guarda");
  });
  it("descarta links que no son del medio o no son https", () => {
    const malos = ["https://otro.com/x", "javascript:alert(1)", "http://lavozdecataratas.com/x", "https://lavozdecataratas.com.otro.com/", ""];
    expect(leerCanal(canal(...malos.map((l) => item("Hola", l))), "voz", T)).toEqual([]);
  });
  it("una hora en el futuro cuenta como ahora, y sin hora no entra", () => {
    expect(leerCanal(canal(item("A", `${VOZ}a`, T + DIA)), "voz", T)[0].fecha).toBe(T);
    expect(leerCanal(canal(`<item><title>B</title><link>${VOZ}b</link></item>`), "voz", T)).toEqual([]);
  });
  it("algo que no es un canal no rompe", () => expect(leerCanal("<html>Error</html>", "voz", T)).toEqual([]));
});

describe("qué se muestra", () => {
  it("deja afuera policiales y accidentes", () => {
    for (const t of ["Detuvieron a un hombre en Iguazú", "Un herido tras un choque en la ruta 12", "Murió un vecino", "Robo en una escuela", "Allanamiento en Villa Alta"]) expect(sirve(nota(t)), t).toBe(false);
    expect(sirve(nota("Un operativo en la ciudad", "ahora", ["Policiales Iguazú"]))).toBe(false);
  });
  it("no confunde las buenas noticias", () => {
    for (const t of ["Navidad en Iguazú sin heridos ni intoxicados en el SAMIC", "Corte de agua en Villa Florida", "Matófilo expone en el museo"]) expect(sirve(nota(t)), t).toBe(true);
    expect(sirve(nota("Encontraron el cuerpo sin vida de un turista"))).toBe(false);
  });
  it("lo nacional entra solo si nombra a Iguazú", () => {
    expect(sirve(nota("Las ventas en el país subieron", "ahora", ["Economía"]))).toBe(false);
    expect(sirve(nota("Una moneda de las Cataratas del Iguazú", "cvi", ["Nacionales"]))).toBe(true);
  });
  it("elige el tema", () => {
    expect(temaDe(nota("Alerta por tormentas"))).toBe("clima");
    expect(temaDe(nota("Energía de Misiones amplía la red"))).toBe("servicios");
    expect(temaDe(nota("El Cataratas Voley cerró el año"))).toBe("deportes");
    expect(temaDe(nota("Un encuentro de vecinos"))).toBe("ciudad");
  });
});

describe("juntar", () => {
  const a = nota("El BCRA emite una moneda conmemorativa de las Cataratas del Iguazú", "actualizate", [], T - 5 * HORA);
  const b = nota("El BCRA emitió una moneda conmemorativa de las Cataratas en plata 925", "cvi", [], T - 3 * HORA);
  it("une la misma noticia, con quien la publicó antes primero", () => {
    const [n, ...resto] = juntar([b, a]);
    expect(resto).toEqual([]);
    expect(n.versiones.map((v) => v.medio)).toEqual(["actualizate", "cvi"]);
  });
  it("no une cosas distintas, del mismo medio ni de otra semana", () => {
    expect(juntar([nota("Festival de música en la plaza", "voz"), nota("Corte de agua en Villa Alta", "cvi")])).toHaveLength(2);
    expect(juntar([a, { ...b, medio: "actualizate" }])).toHaveLength(2);
    expect(juntar([a, { ...b, fecha: a.fecha - 6 * DIA }])).toHaveLength(2);
  });
  it("al elegir un medio, su versión va primero", () => {
    const l = porMedio(juntar([a, b, nota("Otra cosa")]), "cvi");
    expect(l).toHaveLength(1);
    expect(l[0].versiones.map((v) => v.medio)).toEqual(["cvi", "actualizate"]);
  });
});

describe("guardar", () => {
  let db: Almacen;
  let pedidos: Medio[];
  const leer = async (m: Medio) => {
    pedidos.push(m);
    if (m !== "voz") throw new Error("caído");
    return canal(item("Feria en la plaza", `${VOZ}feria`));
  };
  beforeEach(() => {
    db = memoria();
    pedidos = [];
  });
  it("la primera vez espera, y un medio caído no frena a los demás", async () => {
    const { lista, falta } = await noticias(db, T, leer);
    expect(lista.map((n) => n.versiones[0].titulo)).toEqual(["Feria en la plaza"]);
    expect(falta).toBeNull();
    expect(pedidos).toHaveLength(5);
  });
  it("no vuelve a preguntar antes de tiempo, ni siquiera si falló", async () => {
    await actualizar(db, T, leer);
    await actualizar(db, T + MIN, leer);
    expect(pedidos).toHaveLength(5);
    expect(CANALES.cvi.cada).toBeGreaterThanOrEqual(HORA);
  });
  it("si no hay nada guardado, avisa en vez de mostrar una lista vacía", async () => {
    await expect(noticias(db, T, async () => { throw new Error("caído"); })).rejects.toThrow("Todavía no pudimos");
  });
  it("lo viejo deja de verse", async () => {
    await noticias(db, T, leer);
    expect((await noticias(db, T + 8 * DIA, async () => { throw new Error("caído"); })).lista).toEqual([]);
  });
  it("solo quien administra esconde, y se puede volver atrás", async () => {
    const id = (await noticias(db, T, leer)).lista[0].versiones[0].id;
    await expect(esconder(db, vecino, [id])).rejects.toThrow("permiso");
    await esconder(db, admin, [id], T);
    expect((await noticias(db, T, leer)).lista).toEqual([]);
    expect(await escondidas(db, admin, T)).toMatchObject([{ id, titulo: "Feria en la plaza" }]);
    await mostrarDeNuevo(db, admin, id);
    expect((await noticias(db, T, leer)).lista).toHaveLength(1);
  });
});
