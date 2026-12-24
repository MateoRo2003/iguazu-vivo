import sharp from "sharp";
import { beforeEach, expect, test } from "vitest";
import { memoria, type Almacen } from "@/lib/almacen";
import { borrar, cola, DIAS_FOTO, leer, listar, listarMapa, moderar, publicar, resolver, verFoto, type Usuario } from "@/lib/foro";
import { preparar } from "@/lib/fotos";
import { refPost } from "@/lib/temas";
import { DIA } from "@/lib/tipos";

const ana: Usuario = { id: "u-ana", admin: false };
const beto: Usuario = { id: "u-beto", admin: false };
const admin: Usuario = { id: "u-admin", admin: true };

/** Acostada, con la marca de girar y con GPS, como las saca un teléfono. */
const deTelefono = async () =>
  (await sharp({ create: { width: 1600, height: 1000, channels: 3, background: "#a52" } })
    .jpeg()
    .withExif({ IFD0: { Make: "TelefonoDePrueba", Orientation: "6" }, IFD3: { GPSLatitude: "25/1 36/1 0/1", GPSLatitudeRef: "S" } })
    .withMetadata({ orientation: 6 })
    .toBuffer()).toString("base64");

const post = { tema: "mascotas" as const, clase: "perdida", titulo: "Perrita marrón", texto: "Tiene collar rojo.", anonimo: true, en: { lat: -25.6035, lng: -54.5665 } };
let db: Almacen;
beforeEach(() => void (db = memoria()));

test("la foto sale derecha, achicada y sin la ubicación ni la marca del teléfono", async () => {
  const f = await preparar(await deTelefono());
  expect([f.ancho, f.alto]).toEqual([675, 1080]);
  for (const x of [f.grande, f.mini]) {
    const b = Buffer.from(x, "base64");
    const m = await sharp(b).metadata();
    expect(m).toMatchObject({ format: "webp" });
    expect(m.exif).toBeUndefined();
    expect(b.includes("TelefonoDePrueba")).toBe(false);
  }
});

test("solo entran fotos de verdad", async () => {
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><script>1</script></svg>').toString("base64");
  for (const x of [svg, Buffer.from("<html>hola</html>").toString("base64"), "%%%"]) await expect(preparar(x)).rejects.toThrow("No pudimos abrir");
});

test("la foto de algo en revisión la ven solo quien la subió y el moderador, y se borra con la publicación", async () => {
  const foto = await deTelefono();
  const { id, enRevision } = await publicar(db, ana, { ...post, fotos: [foto, foto] });
  expect(enRevision).toBe(true);
  await expect(verFoto(db, id, 0, null)).rejects.toThrow("no está");
  await expect(verFoto(db, id, 0, beto)).rejects.toThrow("no está");
  expect((await verFoto(db, id, 1, ana)).publica).toBe(false);
  expect((await cola(db, admin)).cola[0].fotos).toBe(2);
  await moderar(db, admin, refPost(id), "aprobar");
  expect((await verFoto(db, id, "mini", null)).publica).toBe(true);
  await expect(verFoto(db, id, 2, null)).rejects.toThrow("no está");
  await borrar(db, ana, refPost(id));
  for (const n of [0, 1, "mini"] as const) expect(await db.tomar(`foro:foto:${id}:${n}`)).toBeNull();
});

test("se lista por categoría, y hay que elegir una", async () => {
  await publicar(db, admin, post);
  await publicar(db, admin, { ...post, clase: "encontrada" });
  expect((await listar(db, "mascotas")).posts).toHaveLength(2);
  expect((await listar(db, "mascotas", 0, "encontrada")).posts.map((p) => p.clase)).toEqual(["encontrada"]);
  for (const clase of [undefined, "otra", "constructor"]) await expect(publicar(db, admin, { ...post, clase })).rejects.toThrow("Falta elegir");
});

test("cuando aparece, la marca quien la publicó y sale del mapa", async () => {
  const { id } = await publicar(db, admin, post);
  await expect(resolver(db, beto, id, true)).rejects.toThrow("quien lo publicó");
  expect((await listarMapa(db)).posts).toHaveLength(1);
  await resolver(db, admin, id, true);
  expect((await listarMapa(db)).posts).toHaveLength(0);
  expect((await leer(db, id)).post.resuelto).toBe(true);
  await resolver(db, admin, id, false);
  expect((await listarMapa(db)).posts).toHaveLength(1);
  expect((await listarMapa(db, Date.now() + 46 * DIA)).posts).toHaveLength(0);
});

test("se puede publicar sobre un barrio entero, y las fotos viejas dejan de figurar", async () => {
  const foto = await deTelefono();
  const { id } = await publicar(db, admin, { ...post, en: { barrio: "villa-alta" }, fotos: [foto] }, Date.now() - (DIAS_FOTO + 1) * DIA);
  const { lugar, fotos } = (await leer(db, id)).post;
  expect(lugar).toMatchObject({ nombre: "Barrio Villa Alta", calle: null, barrio: "villa-alta" });
  expect(fotos).toEqual([]);
  await expect(publicar(db, admin, { ...post, en: { barrio: "no-existe" } })).rejects.toThrow("barrio");
});
