// Fotos del foro. Se rehacen siempre en el servidor: así no queda la ubicación ni el modelo del teléfono
// que las cámaras guardan adentro del archivo, y nadie puede subir otra cosa disfrazada de foto.

import sharp from "sharp";
import { Aviso } from "./aviso";

const LADO = 1080;
const LADO_MINI = 240;
const MB = 1024 * 1024;
const FORMATOS = ["jpeg", "png", "webp"];

export interface FotoLista {
  ancho: number;
  alto: number;
  /** WebP en base64. */
  grande: string;
  mini: string;
}

export async function preparar(base64: string): Promise<FotoLista> {
  const original = Buffer.from(base64, "base64");
  if (original.length > 4 * MB) throw new Aviso("Esa foto es muy pesada. Probá con otra.");
  try {
    const abrir = () => sharp(original, { limitInputPixels: 40_000_000 });
    if (!FORMATOS.includes((await abrir().metadata()).format ?? "")) throw new Error("formato");
    // rotate() sin datos endereza según la cámara. Lo demás que trae el archivo no se copia.
    const [grande, mini] = await Promise.all([
      abrir().rotate().resize(LADO, LADO, { fit: "inside", withoutEnlargement: true }).webp({ quality: 72 }).toBuffer({ resolveWithObject: true }),
      abrir().rotate().resize(LADO_MINI, LADO_MINI, { fit: "cover" }).webp({ quality: 65 }).toBuffer(),
    ]);
    return { ancho: grande.info.width, alto: grande.info.height, grande: grande.data.toString("base64"), mini: mini.toString("base64") };
  } catch {
    throw new Aviso("No pudimos abrir una de las fotos. Probá con otra.");
  }
}
