import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoria, type Almacen } from "../src/lib/almacen";
import { actualizar, CANALES, completarFotos, esconder, escondidas, fotoDePagina, fotosDeLista, juntar, leerCanal, leerVideos, mostrarDeNuevo, noticias, sirve, temaDe, type Nota } from "../src/lib/noticias";
import { DIA, HORA, MIN } from "../src/lib/tipos";
import { cuandoSalio, grita, intercalar, porMedio, sinCortes, type Medio, type Noticia } from "../src/lib/titulares";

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
  it("los policiales y accidentes entran, con su tema", () => {
    for (const t of ["Detuvieron a un hombre en Iguazú", "Un herido tras un choque en la ruta 12", "Murió un vecino", "Robo en una escuela", "Allanamiento en Villa Alta", "Argentino muere tras recibir un disparo en Foz", "Un camionero estacionó y desapareció"]) expect([sirve(nota(t)), temaDe(nota(t))], t).toEqual([true, "policiales"]);
    expect(temaDe(nota("Un operativo en la ciudad", "ahora", ["Policiales Iguazú"]))).toBe("policiales");
  });
  it("no confunde las buenas noticias", () => {
    for (const t of ["Navidad en Iguazú sin heridos ni intoxicados en el SAMIC", "Corte de agua en Villa Florida", "Matófilo expone en el museo"]) expect(temaDe(nota(t)), t).not.toBe("policiales");
    expect(temaDe(nota("Encontraron el cuerpo sin vida de un turista"))).toBe("policiales");
  });
  it("lo nacional entra solo si nombra a Iguazú", () => {
    expect(sirve(nota("Las ventas en el país subieron", "ahora", ["Nacionales"]))).toBe(false);
    expect(sirve(nota("Cómo pagar con el celular", "ahora", ["Tecnología"]))).toBe(true);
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
  let pedidos: string[];
  const leer = async (url: string) => {
    pedidos.push(url);
    if (url === `${VOZ}feria`) return `<h1>Feria</h1><img class="wp-image-1" src="https://media.lavozdecataratas.com/a.jpg">`;
    if (url !== CANALES.voz.url) throw new Error("caído");
    return canal(item("Feria en la plaza", `${VOZ}feria`));
  };
  beforeEach(() => {
    db = memoria();
    pedidos = [];
  });
  afterEach(() => vi.useRealTimers());
  it("la primera vez espera, y un medio caído no frena a los demás", async () => {
    const { lista } = await noticias(db, T, leer);
    expect(lista.map((n) => n.versiones[0].titulo)).toEqual(["Feria en la plaza"]);
    expect(pedidos).toHaveLength(5);
  });
  it("no vuelve a preguntar antes de tiempo, ni siquiera si falló", async () => {
    await actualizar(db, T, leer);
    await actualizar(db, T + MIN, leer);
    expect(pedidos).toHaveLength(5);
    expect(CANALES.cvi.cada).toBeGreaterThanOrEqual(HORA);
  });
  it("busca la foto en la nota una sola vez", async () => {
    const { lista, falta } = await noticias(db, T, leer);
    expect(lista[0].versiones[0].foto).toBeUndefined();
    await falta!();
    const despues = await noticias(db, T + MIN, leer);
    expect(despues.lista[0].versiones[0].foto).toBe("https://media.lavozdecataratas.com/a.jpg");
    await completarFotos(db, T + HORA, leer);
    expect(pedidos.filter((p) => p === `${VOZ}feria`)).toHaveLength(1);
  });
  it("si la página de la nota no respondió, prueba otra vez más tarde", async () => {
    let anda = false;
    const cortado = async (url: string) => {
      if (url === `${VOZ}feria` && !anda) throw new Error("caído");
      return leer(url);
    };
    vi.useFakeTimers(); // los turnos se miden con el reloj
    const foto = async (t: number) => {
      vi.setSystemTime(t);
      await completarFotos(db, t, cortado);
      return (await noticias(db, t, cortado)).lista[0].versiones[0].foto;
    };
    await actualizar(db, T, cortado);
    expect(await foto(T)).toBeUndefined();
    anda = true;
    expect(await foto(T + HORA)).toBeUndefined();
    expect(await foto(T + 7 * HORA)).toBe("https://media.lavozdecataratas.com/a.jpg");
  });
  it("las de CVI vienen todas en un pedido", async () => {
    const CVI = "https://cvinoticias.com/v3/";
    const veces: string[] = [];
    const deCvi = async (url: string) => {
      veces.push(url);
      if (url === CANALES.cvi.url) return canal(item("Feria en la plaza", `${CVI}a/`), item("Taller de tejido", `${CVI}b/`), item("Paseo de artesanos", `${CVI}c/`));
      if (url.endsWith("/wp/v2/posts")) return JSON.stringify(["a", "b"].map((x) => ({ link: `${CVI}${x}/`, yoast_head_json: { og_image: [{ url: `https://cvinoticias.com/${x}.jpg` }] } })));
      throw new Error("caído");
    };
    await actualizar(db, T, deCvi);
    await completarFotos(db, T, deCvi);
    expect(veces).not.toContain(`${CVI}wp-json/wp/v2/posts`); // un minuto entre consultas
    await completarFotos(db, T + 2 * MIN, deCvi);
    const fotos = (await noticias(db, T + 2 * MIN, deCvi)).lista.map((n) => n.versiones[0].foto).filter(Boolean).sort();
    expect(fotos).toEqual(["https://cvinoticias.com/a.jpg", "https://cvinoticias.com/b.jpg"]);
    expect(veces.filter((u) => u.startsWith(CVI))).toHaveLength(2);
  });
  it("de la lista solo toma fotos del medio", () => {
    const de = (url: string) => fotosDeLista(JSON.stringify([{ link: "x", yoast_head_json: { og_image: [{ url }] } }]), "cvi").size;
    expect([de("https://cvinoticias.com/a.webp"), de("https://otro.com/a.jpg"), de("javascript:1")]).toEqual([1, 0, 0]);
    expect(fotosDeLista(`[{"link":"x"}]`, "cvi").size).toBe(0);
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

describe("fotos y videos", () => {
  it("elige un tamaño razonable, y solo si la foto es del medio", () => {
    const img = `<img class="wp-post-image" src="${VOZ}g.png" srcset="${VOZ}ch.png 300w, ${VOZ}me.png 768w, ${VOZ}g.png 2048w">`;
    expect(fotoDePagina(img, "voz")).toBe(`${VOZ}me.png`);
    expect(fotoDePagina(`<meta property="og:image" content="https://otro.com/a.jpg">`, "voz")).toBeUndefined();
    expect(fotoDePagina(`<meta property="og:image" content="${VOZ}logo.svg">`, "voz")).toBeUndefined();
  });
  it("no toma las fotos de la Municipalidad, que las bloquea", () => {
    const i = item("Hola", "https://www.iguazu.gob.ar/n").replace("No se guarda", '<img src="https://www.iguazu.gob.ar/f.jpg">');
    expect(leerCanal(canal(i), "muni", T)[0].foto).toBeUndefined();
  });
  it("toma la foto que viene en el canal", () => {
    const i = item("Hola", `${VOZ}n`).replace("No se guarda", `<img src="${VOZ}f.jpg">`);
    expect(leerCanal(canal(i), "voz", T)[0].foto).toBe(`${VOZ}f.jpg`);
  });
  it("lee los videos de la API, y saltea los privados", () => {
    const video = (id: string, videoPublishedAt?: string) => ({ snippet: { title: "Carpinchos en el Paraná #Shorts" }, contentDetails: { videoId: id, videoPublishedAt } });
    const json = JSON.stringify({ items: [video("-FxJ7MwaVXU", new Date(T - DIA).toISOString()), video("mTr61pgwz2g")] });
    const [a, ...resto] = leerVideos(json, "ahora", true, T);
    expect(resto).toEqual([]);
    expect(a).toMatchObject({ titulo: "Carpinchos en el Paraná", fecha: T - DIA, link: "https://www.youtube.com/shorts/-FxJ7MwaVXU", video: { id: "-FxJ7MwaVXU", vertical: true } });
    expect(() => leerVideos(JSON.stringify({ items: [video('"><script>', "2026-12-01T00:00:00Z")] }), "ahora", true, T)).toThrow();
  });
  it("sin clave de YouTube muestra los elegidos a mano, hasta que quedan viejos", async () => {
    const db = memoria();
    const leer = async () => canal();
    expect((await noticias(db, T, leer)).videos.length).toBeGreaterThan(3);
    expect((await noticias(db, T + 60 * DIA, leer)).videos).toEqual([]);
  });
  it("reparte los videos entre las notas", () => {
    const n = (id: string) => ({ tema: "ciudad", versiones: [{ id }] }) as unknown as Noticia;
    const ids = (l: Noticia[]) => l.map((x) => x.versiones[0].id).join("");
    expect(ids(intercalar(["a", "b", "c", "d", "e"].map(n), ["1", "2", "3"].map(n)))).toBe("ab1cd2e3");
    expect(ids(intercalar([], [n("1")]))).toBe("1");
  });
});

describe("cómo se lee", () => {
  it("dice cuándo salió como lo diría cualquiera", () => {
    const ahora = Date.parse("2026-12-27T22:00:00-03:00");
    const salio = (fecha: string) => cuandoSalio(Date.parse(`${fecha}-03:00`), ahora);
    expect(salio("2026-12-27T21:26:00")).toBe("hace 34 min");
    expect(salio("2026-12-27T00:10:00")).toBe("hace 22 h");
    expect(salio("2026-12-26T23:50:00")).toBe("ayer");
    expect(salio("2026-12-26T00:10:00")).toBe("ayer");
    expect(salio("2026-12-24T10:00:00")).toBe("hace 3 días");
    expect(salio("2026-12-21T10:00:00")).toBe("hace 6 días");
    expect(salio("2026-12-20T23:00:00")).toBe("20 de diciembre");
    expect(cuandoSalio(ahora + MIN, ahora)).toBe("hace menos de 1 min");
  });
  it("de madrugada, lo de anoche es de hace un rato", () => {
    const ahora = Date.parse("2026-12-28T01:00:00-03:00");
    expect(cuandoSalio(ahora - 2 * HORA, ahora)).toBe("hace 2 h");
    expect(cuandoSalio(ahora - 7 * HORA, ahora)).toBe("ayer");
  });
  it("cuida dónde se corta un titular", () => {
    // Con "_" en lugar del espacio que no se corta
    const cortes = (titulo: string) => sinCortes(titulo).replaceAll("\u00a0", "_");
    expect(cortes("Bajó el nivel del río Paraná e IMAS restableció la energía eléctrica")).toBe("Bajó el nivel del río Paraná e_IMAS restableció la energía eléctrica");
    expect(cortes("Eclipse solar el 6 de febrero: cómo verlo sin problemas")).toBe("Eclipse solar el 6_de febrero: cómo verlo sin_problemas");
    expect(cortes("Entre 6 y 7 de cada 10 vecinos")).toBe("Entre 6_y_7_de cada 10_vecinos");
    expect(cortes("¿A qué hora juega Argentina?")).toBe("¿A_qué hora juega Argentina?");
    expect(cortes("La 6ª Marcha cerró el 2026 con música")).toBe("La 6ª Marcha cerró el 2026_con_música");
    expect(cortes("Leonardo Tupa - Motopapanoelada")).toBe("Leonardo Tupa_- Motopapanoelada");
    expect(cortes("Así fue la guardia de Bomberos en Navidad")).toBe("Así fue la guardia de Bomberos en_Navidad");
    expect(cortes("SAMIC")).toBe("SAMIC");
  });
  it("reconoce un titular en mayúsculas, y no una sigla", () => {
    expect(grita("CORTE DE LUZ ESTE DOMINGO EN VILLA ALTA")).toBe(true);
    expect(grita("IMAS: corte de agua en Villa Alta")).toBe(false);
    expect(grita("SAMIC")).toBe(false);
  });
});
